from flask import Blueprint, g, jsonify, request
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

from extensions import db
from models.admin_activity_log import AdminActivityLog
from models.queue_token import ACTIVE_TOKEN_STATUSES, QueueToken
from models.service import Service
from models.user import User
from services.analytics_service import (
    get_admin_dashboard_summary,
    get_queue_analytics,
)
from services.queue_service import (
    call_next_customer,
    cancel_token_by_admin,
    get_all_admin_queues,
    get_operating_date,
    list_services_with_queue_summary,
    log_admin_action,
    mark_token_completed,
    mark_token_serving,
    recalculate_queue_wait_times,
    serialize_token_for_admin,
    skip_token_by_admin,
    update_queue_status_by_admin,
)
from utils.decorators import admin_required
from utils.errors import ApiError
from utils.validators import require_json_body, validate_service_payload

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/dashboard")
@admin_required
def admin_dashboard():
    return jsonify(get_admin_dashboard_summary()), 200


@admin_bp.get("/analytics")
@admin_required
def admin_analytics():
    raw_days = request.args.get("days", "7")
    try:
        days = int(raw_days)
    except ValueError:
        days = 7
    return jsonify(get_queue_analytics(days=days)), 200


# --- Service Management ---
@admin_bp.get("/services")
@admin_required
def admin_list_services():
    services = list_services_with_queue_summary(include_inactive=True)
    return jsonify({"services": services}), 200


@admin_bp.post("/services")
@admin_required
def admin_create_service():
    data = require_json_body(request.get_json(silent=True))
    cleaned = validate_service_payload(data, partial=False)

    if Service.query.filter(
        or_(Service.name == cleaned["name"], Service.code == cleaned["code"])
    ).first():
        raise ApiError(
            "A service with this name or code already exists.", 409
        )

    service = Service(**cleaned)
    try:
        db.session.add(service)
        db.session.flush()
        log_admin_action(
            admin_id=g.current_user.id,
            action="CREATE_SERVICE",
            target_type="service",
            target_id=service.id,
            details=f"Created service {service.name} ({service.code})",
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ApiError("Service name or code already exists.", 409)

    return jsonify(
        {"message": "Service created successfully.", "service": service.to_dict()}
    ), 201


@admin_bp.put("/services/<int:service_id>")
@admin_required
def admin_update_service(service_id: int):
    service = db.session.get(Service, service_id)
    if not service:
        raise ApiError("Service not found.", 404)

    data = require_json_body(request.get_json(silent=True))
    cleaned = validate_service_payload(data, partial=True)
    if not cleaned:
        raise ApiError("No valid fields provided for update.", 400)

    if "name" in cleaned:
        dup = Service.query.filter(
            Service.name == cleaned["name"], Service.id != service.id
        ).first()
        if dup:
            raise ApiError("Another service already uses this name.", 409)

    if "code" in cleaned:
        dup = Service.query.filter(
            Service.code == cleaned["code"], Service.id != service.id
        ).first()
        if dup:
            raise ApiError("Another service already uses this code.", 409)

    duration_changed = (
        "average_service_minutes" in cleaned
        and cleaned["average_service_minutes"] != service.average_service_minutes
    )

    for key, val in cleaned.items():
        setattr(service, key, val)

    if duration_changed:
        from models.queue import Queue

        today_q = Queue.query.filter_by(
            service_id=service.id, operating_date=get_operating_date()
        ).first()
        if today_q:
            recalculate_queue_wait_times(today_q.id)

    log_admin_action(
        admin_id=g.current_user.id,
        action="UPDATE_SERVICE",
        target_type="service",
        target_id=service.id,
        details=f"Updated service {service.name}",
    )
    db.session.commit()
    return jsonify(
        {"message": "Service updated successfully.", "service": service.to_dict()}
    ), 200


@admin_bp.delete("/services/<int:service_id>")
@admin_required
def admin_delete_or_deactivate_service(service_id: int):
    service = db.session.get(Service, service_id)
    if not service:
        raise ApiError("Service not found.", 404)

    has_tokens = QueueToken.query.filter_by(service_id=service.id).first() is not None
    hard_delete = request.args.get("hard", "").lower() == "true"

    if hard_delete and not has_tokens:
        name = service.name
        from models.queue import Queue

        Queue.query.filter_by(service_id=service.id).delete()
        db.session.delete(service)
        log_admin_action(
            admin_id=g.current_user.id,
            action="DELETE_SERVICE",
            target_type="service",
            target_id=service_id,
            details=f"Permanently deleted unused service {name}",
        )
        db.session.commit()
        return jsonify({"message": "Service deleted permanently.", "deleted": True}), 200

    service.is_active = False
    service.is_accepting_tokens = False
    log_admin_action(
        admin_id=g.current_user.id,
        action="DEACTIVATE_SERVICE",
        target_type="service",
        target_id=service.id,
        details=f"Deactivated service {service.name}",
    )
    db.session.commit()
    return jsonify(
        {
            "message": "Service deactivated.",
            "deleted": False,
            "service": service.to_dict(),
        }
    ), 200


# --- Queue Management ---
@admin_bp.get("/queues")
@admin_required
def admin_list_queues():
    queues = get_all_admin_queues()
    return jsonify(
        {"operating_date": get_operating_date().isoformat(), "queues": queues}
    ), 200


@admin_bp.patch("/queues/<int:queue_id>/status")
@admin_required
def admin_update_queue_status(queue_id: int):
    data = require_json_body(request.get_json(silent=True))
    new_status = (data.get("status") or "").strip().lower()
    queue_data = update_queue_status_by_admin(
        g.current_user.id, queue_id, new_status
    )
    return jsonify(
        {"message": f"Queue status updated to {new_status}.", "queue": queue_data}
    ), 200


@admin_bp.post("/queues/<int:queue_id>/call-next")
@admin_required
def admin_call_next(queue_id: int):
    token_data = call_next_customer(g.current_user.id, queue_id)
    return jsonify(
        {
            "message": f"Called token {token_data['token_number']}.",
            "token": token_data,
        }
    ), 200


@admin_bp.post("/tokens/<int:token_id>/serve")
@admin_required
def admin_mark_serving(token_id: int):
    token_data = mark_token_serving(g.current_user.id, token_id)
    return jsonify(
        {
            "message": f"Now serving token {token_data['token_number']}.",
            "token": token_data,
        }
    ), 200


@admin_bp.post("/tokens/<int:token_id>/complete")
@admin_required
def admin_mark_completed(token_id: int):
    token_data = mark_token_completed(g.current_user.id, token_id)
    return jsonify(
        {
            "message": f"Completed token {token_data['token_number']}.",
            "token": token_data,
        }
    ), 200


@admin_bp.post("/tokens/<int:token_id>/skip")
@admin_required
def admin_skip_token(token_id: int):
    token_data = skip_token_by_admin(g.current_user.id, token_id)
    return jsonify(
        {
            "message": f"Skipped token {token_data['token_number']}.",
            "token": token_data,
        }
    ), 200


@admin_bp.post("/tokens/<int:token_id>/cancel")
@admin_required
def admin_cancel_token(token_id: int):
    token_data = cancel_token_by_admin(g.current_user.id, token_id)
    return jsonify(
        {
            "message": f"Cancelled token {token_data['token_number']}.",
            "token": token_data,
        }
    ), 200


# --- Customer Management ---
@admin_bp.get("/customers")
@admin_required
def admin_list_customers():
    q_text = (request.args.get("q") or "").strip().lower()
    query = User.query.filter_by(role="customer")
    if q_text:
        pattern = f"%{q_text}%"
        query = query.filter(
            or_(
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
                User.phone.ilike(pattern),
            )
        )
    customers = query.order_by(User.created_at.desc()).all()

    items = []
    for cust in customers:
        tokens = cust.tokens.order_by(QueueToken.joined_at.desc()).all()
        active_tok = next(
            (t for t in tokens if t.status in ACTIVE_TOKEN_STATUSES), None
        )
        items.append(
            {
                **cust.to_dict(),
                "total_tokens": len(tokens),
                "completed_tokens": sum(1 for t in tokens if t.status == "completed"),
                "cancelled_tokens": sum(1 for t in tokens if t.status == "cancelled"),
                "active_token": serialize_token_for_admin(active_tok)
                if active_tok
                else None,
            }
        )
    return jsonify({"customers": items}), 200


@admin_bp.get("/customers/<int:user_id>")
@admin_required
def admin_customer_detail(user_id: int):
    customer = User.query.filter_by(id=user_id, role="customer").first()
    if not customer:
        raise ApiError("Customer not found.", 404)
    tokens = (
        QueueToken.query.filter_by(customer_id=customer.id)
        .order_by(QueueToken.joined_at.desc())
        .limit(25)
        .all()
    )
    return jsonify(
        {
            "customer": customer.to_dict(),
            "tokens": [serialize_token_for_admin(t) for t in tokens],
        }
    ), 200


@admin_bp.patch("/customers/<int:user_id>/status")
@admin_required
def admin_toggle_customer_status(user_id: int):
    customer = User.query.filter_by(id=user_id, role="customer").first()
    if not customer:
        raise ApiError("Customer not found.", 404)

    data = require_json_body(request.get_json(silent=True))
    is_active = data.get("is_active")
    if not isinstance(is_active, bool):
        raise ApiError("is_active must be a boolean.", 400)

    customer.is_active = is_active
    log_admin_action(
        admin_id=g.current_user.id,
        action="UPDATE_CUSTOMER_STATUS",
        target_type="user",
        target_id=customer.id,
        details=f"Set customer {customer.email} active={is_active}",
    )
    db.session.commit()
    return jsonify(
        {
            "message": f"Customer account {'activated' if is_active else 'deactivated'}.",
            "customer": customer.to_dict(),
        }
    ), 200


@admin_bp.get("/logs")
@admin_required
def admin_activity_logs():
    logs = (
        AdminActivityLog.query.order_by(AdminActivityLog.created_at.desc())
        .limit(50)
        .all()
    )
    return jsonify({"logs": [log.to_dict() for log in logs]}), 200
