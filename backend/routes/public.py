from flask import Blueprint, jsonify
from sqlalchemy import text

from extensions import db
from models.queue import Queue
from models.service import Service
from services.queue_service import (
    get_live_queue_snapshot,
    get_operating_date,
    list_services_with_queue_summary,
)

public_bp = Blueprint("public", __name__, url_prefix="/api")


@public_bp.get("/health")
def health_check():
    db.session.execute(text("SELECT 1"))
    return jsonify({"status": "ok", "service": "QueueLess API"}), 200


@public_bp.get("/services")
def get_public_services():
    services = list_services_with_queue_summary(include_inactive=False)
    return jsonify({"services": services}), 200


@public_bp.get("/queues/live")
def get_public_live_queues():
    op_date = get_operating_date()
    queues = (
        Queue.query.filter_by(operating_date=op_date)
        .join(Service, Queue.service_id == Service.id)
        .filter(Service.is_active.is_(True))
        .order_by(Service.name.asc())
        .all()
    )
    snapshots = [get_live_queue_snapshot(q.id) for q in queues]
    return jsonify({"operating_date": op_date.isoformat(), "queues": snapshots}), 200


@public_bp.get("/queues/<int:queue_id>/live")
def get_public_queue_detail(queue_id: int):
    snapshot = get_live_queue_snapshot(queue_id)
    return jsonify(snapshot), 200
