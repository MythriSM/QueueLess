from flask import Blueprint, g, jsonify, request

from models.queue_token import ACTIVE_TOKEN_STATUSES, QueueToken
from services.queue_service import (
    cancel_token_by_customer,
    get_live_queue_snapshot,
    join_service_queue,
    list_services_with_queue_summary,
    serialize_token_for_customer,
)
from utils.decorators import customer_required
from utils.errors import ApiError
from utils.validators import require_json_body

customer_bp = Blueprint("customer", __name__, url_prefix="/api/customer")


@customer_bp.get("/dashboard")
@customer_required
def customer_dashboard():
    user = g.current_user
    services = list_services_with_queue_summary(include_inactive=False)

    active_tokens_rows = (
        QueueToken.query.filter(
            QueueToken.customer_id == user.id,
            QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
        )
        .order_by(QueueToken.joined_at.desc())
        .all()
    )
    active_tokens = [serialize_token_for_customer(t) for t in active_tokens_rows]

    recent_history_rows = (
        QueueToken.query.filter(
            QueueToken.customer_id == user.id,
            QueueToken.status.notin_(ACTIVE_TOKEN_STATUSES),
        )
        .order_by(QueueToken.joined_at.desc())
        .limit(5)
        .all()
    )
    recent_history = [serialize_token_for_customer(t) for t in recent_history_rows]

    active_queues = [
        svc
        for svc in services
        if svc.get("today_queue", {}).get("status") == "open"
    ]

    return jsonify(
        {
            "user": user.to_dict(),
            "active_tokens": active_tokens,
            "primary_token": active_tokens[0] if active_tokens else None,
            "services": services,
            "active_queues": active_queues,
            "recent_history": recent_history,
        }
    ), 200


@customer_bp.get("/services")
@customer_required
def customer_services():
    user = g.current_user
    services = list_services_with_queue_summary(include_inactive=False)
    active_tokens = QueueToken.query.filter(
        QueueToken.customer_id == user.id,
        QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
    ).all()
    active_by_service = {t.service_id: t.id for t in active_tokens}

    for svc in services:
        svc["customer_active_token_id"] = active_by_service.get(svc["id"])

    return jsonify({"services": services}), 200


@customer_bp.post("/queues/join")
@customer_required
def join_queue():
    data = require_json_body(request.get_json(silent=True))
    raw_service_id = data.get("service_id")
    try:
        service_id = int(raw_service_id)
    except (TypeError, ValueError):
        raise ApiError("A valid service_id is required.", 400)

    token_data = join_service_queue(
        customer_id=g.current_user.id,
        service_id=service_id,
        notes=data.get("notes"),
    )
    return jsonify(
        {"message": "Successfully joined the queue.", "token": token_data}
    ), 201


@customer_bp.get("/tokens")
@customer_required
def list_customer_tokens():
    user = g.current_user
    scope = (request.args.get("scope") or "all").lower()
    status_filter = (request.args.get("status") or "").lower().strip()

    query = QueueToken.query.filter_by(customer_id=user.id)
    if scope == "active":
        query = query.filter(QueueToken.status.in_(ACTIVE_TOKEN_STATUSES))
    elif scope == "history":
        query = query.filter(QueueToken.status.notin_(ACTIVE_TOKEN_STATUSES))

    if status_filter:
        query = query.filter(QueueToken.status == status_filter)

    rows = query.order_by(QueueToken.joined_at.desc()).all()
    return jsonify(
        {"tokens": [serialize_token_for_customer(t) for t in rows]}
    ), 200


@customer_bp.get("/tokens/<int:token_id>")
@customer_required
def get_customer_token_detail(token_id: int):
    token = QueueToken.query.filter_by(
        id=token_id, customer_id=g.current_user.id
    ).first()
    if not token:
        raise ApiError("Queue token not found.", 404)
    return jsonify({"token": serialize_token_for_customer(token)}), 200


@customer_bp.post("/tokens/<int:token_id>/cancel")
@customer_required
def cancel_customer_token(token_id: int):
    token_data = cancel_token_by_customer(g.current_user.id, token_id)
    return jsonify(
        {"message": "Queue token cancelled successfully.", "token": token_data}
    ), 200


@customer_bp.get("/queues/<int:queue_id>/live")
@customer_required
def get_customer_live_queue(queue_id: int):
    snapshot = get_live_queue_snapshot(queue_id)
    customer_token = QueueToken.query.filter(
        QueueToken.queue_id == queue_id,
        QueueToken.customer_id == g.current_user.id,
        QueueToken.status.in_(ACTIVE_TOKEN_STATUSES),
    ).first()
    snapshot["customer_token"] = (
        serialize_token_for_customer(customer_token) if customer_token else None
    )
    return jsonify(snapshot), 200
