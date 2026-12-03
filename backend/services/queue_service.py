from datetime import date
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from extensions import db
from models.admin_activity_log import AdminActivityLog
from models.queue import Queue
from models.queue_token import ACTIVE_TOKEN_STATUSES, QueueToken
from models.service import Service
from models.user import utcnow
from utils.errors import ApiError


def get_operating_date() -> date:
    return date.today()


def log_admin_action(
    admin_id: int,
    action: str,
    target_type: str,
    target_id: int | None = None,
    details: str | None = None,
) -> None:
    entry = AdminActivityLog(
        admin_id=admin_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details,
    )
    db.session.add(entry)


def get_or_create_today_queue(
    service_id: int, operating_date: date | None = None, lock: bool = False
) -> Queue:
    op_date = operating_date or get_operating_date()
    query = Queue.query.filter_by(service_id=service_id, operating_date=op_date)
    if lock:
        query = query.with_for_update()
    queue = query.first()
    if queue:
        return queue

    try:
        with db.session.begin_nested():
            queue = Queue(
                service_id=service_id,
                operating_date=op_date,
                status="open",
                last_token_seq=0,
            )
            db.session.add(queue)
            db.session.flush()
    except IntegrityError:
        pass

    query = Queue.query.filter_by(service_id=service_id, operating_date=op_date)
    if lock:
        query = query.with_for_update()
    queue = query.first()
    if not queue:
        raise ApiError("Unable to initialize queue for service.", 500)
    return queue


def recalculate_queue_wait_times(queue_id: int) -> None:
    queue = db.session.get(Queue, queue_id)
    if not queue:
        return
    service = db.session.get(Service, queue.service_id)
    avg_minutes = service.average_service_minutes if service else 10

    active_at_counter = QueueToken.query.filter(
        QueueToken.queue_id == queue_id,
        QueueToken.status.in_(("called", "serving")),
    ).count()

    waiting_tokens = (
        QueueToken.query.filter_by(queue_id=queue_id, status="waiting")
        .order_by(QueueToken.sequence_number.asc())
        .all()
    )

    for idx, token in enumerate(waiting_tokens):
        token.estimated_wait_minutes = (idx + active_at_counter) * avg_minutes

    active_tokens = QueueToken.query.filter(
        QueueToken.queue_id == queue_id,
        QueueToken.status.in_(("called", "serving")),
    ).all()
    for token in active_tokens:
        token.estimated_wait_minutes = 0


def compute_token_live_metrics(token: QueueToken) -> dict:
    service = token.service or db.session.get(Service, token.service_id)
    queue = token.queue or db.session.get(Queue, token.queue_id)
    avg_minutes = service.average_service_minutes if service else 10

    active_tokens = (
        QueueToken.query.filter(
            QueueToken.queue_id == token.queue_id,
            QueueToken.status.in_(("called", "serving")),
        )
        .order_by(QueueToken.sequence_number.asc())
        .all()
    )
    serving_token = next((t for t in active_tokens if t.status == "serving"), None)
    called_token = next((t for t in active_tokens if t.status == "called"), None)
    current_token = serving_token or called_token

    waiting_count = QueueToken.query.filter_by(
        queue_id=token.queue_id, status="waiting"
    ).count()

    if token.status == "waiting":
        waiting_ahead = QueueToken.query.filter(
            QueueToken.queue_id == token.queue_id,
            QueueToken.status == "waiting",
            QueueToken.sequence_number < token.sequence_number,
        ).count()
        active_ahead = len(active_tokens)
        customers_ahead = waiting_ahead
        queue_position = waiting_ahead + 1
        estimated_wait_minutes = (waiting_ahead + active_ahead) * avg_minutes
    elif token.status in ("called", "serving"):
        customers_ahead = 0
        queue_position = 0
        estimated_wait_minutes = 0
    else:
        customers_ahead = None
        queue_position = None
        estimated_wait_minutes = token.estimated_wait_minutes

    return {
        "queue_position": queue_position,
        "customers_ahead": customers_ahead,
        "active_at_counter": len(active_tokens),
        "estimated_wait_minutes": estimated_wait_minutes,
        "current_serving_token_number": current_token.token_number
        if current_token
        else None,
        "current_serving_status": current_token.status if current_token else None,
        "waiting_count": waiting_count,
        "can_cancel": token.status in ("waiting", "called"),
        "service": service.to_dict() if service else None,
        "queue": queue.to_dict() if queue else None,
    }


def serialize_token_for_customer(token: QueueToken) -> dict:
    data = token.to_dict()
    data.update(compute_token_live_metrics(token))
    return data


def serialize_token_for_admin(token: QueueToken) -> dict:
    data = serialize_token_for_customer(token)
    if token.customer:
        data["customer"] = {
            "id": token.customer.id,
            "full_name": token.customer.full_name,
            "email": token.customer.email,
            "phone": token.customer.phone,
        }
    return data


def list_services_with_queue_summary(include_inactive: bool = False) -> list[dict]:
    op_date = get_operating_date()
    query = Service.query
    if not include_inactive:
        query = query.filter_by(is_active=True)
    services = query.order_by(Service.name.asc()).all()

    queues_by_service = {
        q.service_id: q
        for q in Queue.query.filter_by(operating_date=op_date).all()
    }

    result = []
    for svc in services:
        item = svc.to_dict()
        q = queues_by_service.get(svc.id)
        if q:
            waiting_count = QueueToken.query.filter_by(
                queue_id=q.id, status="waiting"
            ).count()
            serving_count = QueueToken.query.filter(
                QueueToken.queue_id == q.id,
                QueueToken.status.in_(("called", "serving")),
            ).count()
            completed_count = QueueToken.query.filter_by(
                queue_id=q.id, status="completed"
            ).count()
            current_tok = (
                QueueToken.query.filter(
                    QueueToken.queue_id == q.id,
                    QueueToken.status.in_(("serving", "called")),
                )
                .order_by(QueueToken.sequence_number.asc())
                .first()
            )
            item["today_queue"] = {
                **q.to_dict(),
                "waiting_count": waiting_count,
                "serving_count": serving_count,
                "completed_count": completed_count,
                "current_token_number": current_tok.token_number
                if current_tok
                else None,
                "estimated_wait_minutes": (waiting_count + serving_count)
                * svc.average_service_minutes,
            }
        else:
            item["today_queue"] = {
                "id": None,
                "service_id": svc.id,
                "operating_date": op_date.isoformat(),
                "status": "open" if svc.is_accepting_tokens else "closed",
                "last_token_seq": 0,
                "waiting_count": 0,
                "serving_count": 0,
                "completed_count": 0,
                "current_token_number": None,
                "estimated_wait_minutes": 0,
            }
        result.append(item)
    return result


def join_service_queue(
    customer_id: int, service_id: int, notes: str | None = None
) -> dict:
    service = db.session.get(Service, service_id)
    if not service or not service.is_active:
        raise ApiError("The selected service is not available.", 404)
    if not service.is_accepting_tokens:
        raise ApiError(
            "This service is currently not accepting new queue tokens.", 409
        )

    cleaned_notes = (notes or "").strip() or None
    if cleaned_notes and len(cleaned_notes) > 500:
        raise ApiError("Notes cannot exceed 500 characters.", 400)

    op_date = get_operating_date()

    try:
        queue = get_or_create_today_queue(
            service_id=service.id, operating_date=op_date, lock=True
        )
        if queue.status != "open":
            raise ApiError(
                f"Today's queue for {service.name} is currently {queue.status}.",
                409,
            )

        existing = QueueToken.query.filter(
            QueueToken.queue_id == queue.id,
            QueueToken.customer_id == customer_id,
            QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
        ).first()
        if existing:
            raise ApiError(
                f"You already have an active token ({existing.token_number}) in this queue.",
                409,
                details={"existing_token_id": existing.id},
            )

        if (
            service.max_daily_tokens is not None
            and queue.last_token_seq >= service.max_daily_tokens
        ):
            raise ApiError(
                "Daily token limit reached for this service. Please try again tomorrow.",
                409,
            )

        queue.last_token_seq += 1
        next_seq = queue.last_token_seq
        token_number = f"{service.code}-{next_seq:03d}"

        waiting_ahead = QueueToken.query.filter_by(
            queue_id=queue.id, status="waiting"
        ).count()
        active_ahead = QueueToken.query.filter(
            QueueToken.queue_id == queue.id,
            QueueToken.status.in_(("called", "serving")),
        ).count()
        est_wait = (waiting_ahead + active_ahead) * service.average_service_minutes

        token = QueueToken(
            queue_id=queue.id,
            service_id=service.id,
            customer_id=customer_id,
            operating_date=op_date,
            sequence_number=next_seq,
            token_number=token_number,
            status="waiting",
            notes=cleaned_notes,
            estimated_wait_minutes=est_wait,
            joined_at=utcnow(),
        )
        db.session.add(token)
        db.session.commit()
        return serialize_token_for_customer(token)
    except ApiError:
        db.session.rollback()
        raise
    except IntegrityError:
        db.session.rollback()
        raise ApiError(
            "Queue state changed concurrently. Please try joining again.", 409
        )


def cancel_token_by_customer(customer_id: int, token_id: int) -> dict:
    try:
        token = (
            QueueToken.query.filter_by(id=token_id, customer_id=customer_id)
            .with_for_update()
            .first()
        )
        if not token:
            raise ApiError("Queue token not found.", 404)
        if token.status not in ("waiting", "called"):
            raise ApiError(
                f"Cannot cancel a token that is already '{token.status}'.", 409
            )

        token.status = "cancelled"
        token.cancelled_at = utcnow()
        token.estimated_wait_minutes = 0

        queue = db.session.get(Queue, token.queue_id)
        if queue and queue.current_serving_token_id == token.id:
            queue.current_serving_token_id = None

        recalculate_queue_wait_times(token.queue_id)
        db.session.commit()
        return serialize_token_for_customer(token)
    except ApiError:
        db.session.rollback()
        raise


def get_live_queue_snapshot(queue_id: int) -> dict:
    queue = db.session.get(Queue, queue_id)
    if not queue:
        raise ApiError("Queue not found.", 404)
    service = db.session.get(Service, queue.service_id)

    tokens = (
        QueueToken.query.filter_by(queue_id=queue.id)
        .order_by(QueueToken.sequence_number.asc())
        .all()
    )

    serving = [t for t in tokens if t.status == "serving"]
    called = [t for t in tokens if t.status == "called"]
    waiting = [t for t in tokens if t.status == "waiting"]
    completed_count = sum(1 for t in tokens if t.status == "completed")
    skipped_count = sum(1 for t in tokens if t.status == "skipped")
    cancelled_count = sum(1 for t in tokens if t.status == "cancelled")

    current_token = serving[0] if serving else (called[0] if called else None)
    active_ahead = len(serving) + len(called)
    avg_minutes = service.average_service_minutes if service else 10

    waiting_list = [
        {
            "id": t.id,
            "token_number": t.token_number,
            "status": t.status,
            "position": idx + 1,
            "estimated_wait_minutes": (idx + active_ahead) * avg_minutes,
            "joined_at": t.joined_at.isoformat() + "Z" if t.joined_at else None,
        }
        for idx, t in enumerate(waiting)
    ]

    return {
        "queue": queue.to_dict(),
        "service": service.to_dict() if service else None,
        "current_token": {
            "id": current_token.id,
            "token_number": current_token.token_number,
            "status": current_token.status,
        }
        if current_token
        else None,
        "counts": {
            "waiting": len(waiting),
            "called": len(called),
            "serving": len(serving),
            "completed": completed_count,
            "skipped": skipped_count,
            "cancelled": cancelled_count,
        },
        "waiting_tokens": waiting_list,
    }


def call_next_customer(admin_id: int, queue_id: int) -> dict:
    try:
        queue = Queue.query.filter_by(id=queue_id).with_for_update().first()
        if not queue:
            raise ApiError("Queue not found.", 404)
        if queue.status == "closed":
            raise ApiError("Cannot call next customer on a closed queue.", 409)

        existing_active = QueueToken.query.filter(
            QueueToken.queue_id == queue.id,
            QueueToken.status.in_(("called", "serving")),
        ).first()
        if existing_active:
            raise ApiError(
                f"Token {existing_active.token_number} is currently '{existing_active.status}'. Complete or skip it before calling the next customer.",
                409,
            )

        next_token = (
            QueueToken.query.filter_by(queue_id=queue.id, status="waiting")
            .order_by(QueueToken.sequence_number.asc())
            .with_for_update()
            .first()
        )
        if not next_token:
            raise ApiError("No waiting customers left in this queue.", 404)

        next_token.status = "called"
        next_token.called_at = utcnow()
        next_token.estimated_wait_minutes = 0
        queue.current_serving_token_id = next_token.id

        recalculate_queue_wait_times(queue.id)
        log_admin_action(
            admin_id=admin_id,
            action="CALL_NEXT",
            target_type="queue_token",
            target_id=next_token.id,
            details=f"Called token {next_token.token_number}",
        )
        db.session.commit()
        return serialize_token_for_admin(next_token)
    except ApiError:
        db.session.rollback()
        raise


def mark_token_serving(admin_id: int, token_id: int) -> dict:
    try:
        token = QueueToken.query.filter_by(id=token_id).with_for_update().first()
        if not token:
            raise ApiError("Token not found.", 404)
        if token.status != "called":
            raise ApiError(
                f"Only a 'called' token can be marked as serving (current status: '{token.status}').",
                409,
            )

        queue = Queue.query.filter_by(id=token.queue_id).with_for_update().first()
        token.status = "serving"
        token.serving_started_at = utcnow()
        token.estimated_wait_minutes = 0
        if queue:
            queue.current_serving_token_id = token.id

        recalculate_queue_wait_times(token.queue_id)
        log_admin_action(
            admin_id=admin_id,
            action="MARK_SERVING",
            target_type="queue_token",
            target_id=token.id,
            details=f"Started serving token {token.token_number}",
        )
        db.session.commit()
        return serialize_token_for_admin(token)
    except ApiError:
        db.session.rollback()
        raise


def mark_token_completed(admin_id: int, token_id: int) -> dict:
    try:
        token = QueueToken.query.filter_by(id=token_id).with_for_update().first()
        if not token:
            raise ApiError("Token not found.", 404)
        if token.status not in ("serving", "called"):
            raise ApiError(
                f"Only a 'serving' or 'called' token can be marked completed (current status: '{token.status}').",
                409,
            )

        queue = Queue.query.filter_by(id=token.queue_id).with_for_update().first()
        now = utcnow()
        if not token.serving_started_at:
            token.serving_started_at = now
        token.status = "completed"
        token.completed_at = now
        token.estimated_wait_minutes = 0
        if queue and queue.current_serving_token_id == token.id:
            queue.current_serving_token_id = None

        recalculate_queue_wait_times(token.queue_id)
        log_admin_action(
            admin_id=admin_id,
            action="MARK_COMPLETED",
            target_type="queue_token",
            target_id=token.id,
            details=f"Completed token {token.token_number}",
        )
        db.session.commit()
        return serialize_token_for_admin(token)
    except ApiError:
        db.session.rollback()
        raise


def skip_token_by_admin(admin_id: int, token_id: int) -> dict:
    try:
        token = QueueToken.query.filter_by(id=token_id).with_for_update().first()
        if not token:
            raise ApiError("Token not found.", 404)
        if token.status not in ("waiting", "called", "serving"):
            raise ApiError(
                f"Cannot skip a token with status '{token.status}'.", 409
            )

        queue = Queue.query.filter_by(id=token.queue_id).with_for_update().first()
        token.status = "skipped"
        token.skipped_at = utcnow()
        token.estimated_wait_minutes = 0
        if queue and queue.current_serving_token_id == token.id:
            queue.current_serving_token_id = None

        recalculate_queue_wait_times(token.queue_id)
        log_admin_action(
            admin_id=admin_id,
            action="SKIP_TOKEN",
            target_type="queue_token",
            target_id=token.id,
            details=f"Skipped token {token.token_number}",
        )
        db.session.commit()
        return serialize_token_for_admin(token)
    except ApiError:
        db.session.rollback()
        raise


def cancel_token_by_admin(admin_id: int, token_id: int) -> dict:
    try:
        token = QueueToken.query.filter_by(id=token_id).with_for_update().first()
        if not token:
            raise ApiError("Token not found.", 404)
        if token.status not in ("waiting", "called"):
            raise ApiError(
                f"Cannot cancel a token with status '{token.status}'.", 409
            )

        queue = Queue.query.filter_by(id=token.queue_id).with_for_update().first()
        token.status = "cancelled"
        token.cancelled_at = utcnow()
        token.estimated_wait_minutes = 0
        if queue and queue.current_serving_token_id == token.id:
            queue.current_serving_token_id = None

        recalculate_queue_wait_times(token.queue_id)
        log_admin_action(
            admin_id=admin_id,
            action="CANCEL_TOKEN",
            target_type="queue_token",
            target_id=token.id,
            details=f"Cancelled token {token.token_number}",
        )
        db.session.commit()
        return serialize_token_for_admin(token)
    except ApiError:
        db.session.rollback()
        raise


def update_queue_status_by_admin(
    admin_id: int, queue_id: int, new_status: str
) -> dict:
    if new_status not in ("open", "paused", "closed"):
        raise ApiError("Queue status must be 'open', 'paused', or 'closed'.", 400)

    queue = db.session.get(Queue, queue_id)
    if not queue:
        raise ApiError("Queue not found.", 404)

    queue.status = new_status
    log_admin_action(
        admin_id=admin_id,
        action="UPDATE_QUEUE_STATUS",
        target_type="queue",
        target_id=queue.id,
        details=f"Set queue #{queue.id} status to {new_status}",
    )
    db.session.commit()
    return queue.to_dict()


def get_all_admin_queues(operating_date: date | None = None) -> list[dict]:
    op_date = operating_date or get_operating_date()
    services = Service.query.filter_by(is_active=True).order_by(Service.name.asc()).all()
    queues = {
        q.service_id: q
        for q in Queue.query.filter_by(operating_date=op_date).all()
    }

    # Ensure every active service has a visible queue entry for today
    created_any = False
    for svc in services:
        if svc.id not in queues:
            q = get_or_create_today_queue(svc.id, operating_date=op_date)
            queues[svc.id] = q
            created_any = True
    if created_any:
        db.session.commit()

    all_queues = (
        Queue.query.filter_by(operating_date=op_date)
        .join(Service, Queue.service_id == Service.id)
        .order_by(Service.name.asc())
        .all()
    )

    result = []
    for q in all_queues:
        tokens = (
            QueueToken.query.filter_by(queue_id=q.id)
            .order_by(QueueToken.sequence_number.asc())
            .all()
        )
        serialized_tokens = [serialize_token_for_admin(t) for t in tokens]
        counts = {
            "waiting": sum(1 for t in tokens if t.status == "waiting"),
            "called": sum(1 for t in tokens if t.status == "called"),
            "serving": sum(1 for t in tokens if t.status == "serving"),
            "completed": sum(1 for t in tokens if t.status == "completed"),
            "skipped": sum(1 for t in tokens if t.status == "skipped"),
            "cancelled": sum(1 for t in tokens if t.status == "cancelled"),
            "total": len(tokens),
        }
        current_tok = next(
            (t for t in serialized_tokens if t["status"] in ("serving", "called")),
            None,
        )
        result.append(
            {
                "queue": q.to_dict(),
                "service": q.service.to_dict() if q.service else None,
                "counts": counts,
                "current_token": current_tok,
                "tokens": serialized_tokens,
            }
        )
    return result
