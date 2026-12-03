from datetime import date, timedelta
from sqlalchemy import func

from extensions import db
from models.admin_activity_log import AdminActivityLog
from models.queue import Queue
from models.queue_token import QueueToken
from models.service import Service
from models.user import User
from services.queue_service import get_operating_date


def _compute_avg_wait_minutes(tokens: list[QueueToken]) -> float:
    durations = []
    for tok in tokens:
        start = tok.joined_at
        end = tok.serving_started_at or tok.called_at
        if start and end and end >= start:
            durations.append((end - start).total_seconds() / 60.0)
    if durations:
        return round(sum(durations) / len(durations), 1)
    # Fallback to average of estimated waits if no tokens have been called yet
    waiting_est = [t.estimated_wait_minutes for t in tokens if t.status == "waiting"]
    if waiting_est:
        return round(sum(waiting_est) / len(waiting_est), 1)
    return 0.0


def get_admin_dashboard_summary() -> dict:
    op_date = get_operating_date()

    total_customers = User.query.filter_by(role="customer").count()
    total_services = Service.query.filter_by(is_active=True).count()
    total_active_queues = Queue.query.filter(
        Queue.operating_date == op_date,
        Queue.status.in_(("open", "paused")),
    ).count()

    today_tokens = QueueToken.query.filter_by(operating_date=op_date).all()
    waiting_customers = sum(1 for t in today_tokens if t.status == "waiting")
    serving_customers = sum(
        1 for t in today_tokens if t.status in ("called", "serving")
    )
    completed_tokens = QueueToken.query.filter_by(status="completed").count()
    completed_today = sum(1 for t in today_tokens if t.status == "completed")

    all_tokens_for_wait = QueueToken.query.filter(
        QueueToken.status.in_(("called", "serving", "completed", "waiting"))
    ).all()
    average_wait_minutes = _compute_avg_wait_minutes(all_tokens_for_wait)

    # Status distribution across all tokens for donut chart
    status_counts = (
        db.session.query(QueueToken.status, func.count(QueueToken.id))
        .group_by(QueueToken.status)
        .all()
    )
    status_breakdown = {
        status: count for status, count in status_counts
    }

    # Service breakdown for bar chart
    services = Service.query.filter_by(is_active=True).order_by(Service.name.asc()).all()
    service_stats = []
    for svc in services:
        svc_tokens = [t for t in today_tokens if t.service_id == svc.id]
        service_stats.append(
            {
                "service_id": svc.id,
                "service_name": svc.name,
                "service_code": svc.code,
                "waiting": sum(1 for t in svc_tokens if t.status == "waiting"),
                "serving": sum(
                    1 for t in svc_tokens if t.status in ("called", "serving")
                ),
                "completed": sum(1 for t in svc_tokens if t.status == "completed"),
                "total_today": len(svc_tokens),
                "avg_service_minutes": svc.average_service_minutes,
            }
        )

    recent_logs = (
        AdminActivityLog.query.order_by(AdminActivityLog.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "operating_date": op_date.isoformat(),
        "kpis": {
            "total_customers": total_customers,
            "total_services": total_services,
            "total_active_queues": total_active_queues,
            "waiting_customers": waiting_customers,
            "serving_customers": serving_customers,
            "completed_tokens": completed_tokens,
            "completed_today": completed_today,
            "average_wait_minutes": average_wait_minutes,
        },
        "status_breakdown": status_breakdown,
        "service_stats": service_stats,
        "recent_activity": [log.to_dict() for log in recent_logs],
    }


def get_queue_analytics(days: int = 7) -> dict:
    days = max(1, min(days, 30))
    end_date = get_operating_date()
    start_date = end_date - timedelta(days=days - 1)

    tokens_in_range = QueueToken.query.filter(
        QueueToken.operating_date >= start_date,
        QueueToken.operating_date <= end_date,
    ).all()

    daily_map = {}
    for offset in range(days):
        d = start_date + timedelta(days=offset)
        daily_map[d.isoformat()] = {
            "date": d.isoformat(),
            "total": 0,
            "completed": 0,
            "cancelled": 0,
            "skipped": 0,
            "active": 0,
        }

    for tok in tokens_in_range:
        key = tok.operating_date.isoformat()
        if key not in daily_map:
            continue
        daily_map[key]["total"] += 1
        if tok.status == "completed":
            daily_map[key]["completed"] += 1
        elif tok.status == "cancelled":
            daily_map[key]["cancelled"] += 1
        elif tok.status == "skipped":
            daily_map[key]["skipped"] += 1
        else:
            daily_map[key]["active"] += 1

    services = Service.query.order_by(Service.name.asc()).all()
    service_performance = []
    for svc in services:
        svc_tokens = [t for t in tokens_in_range if t.service_id == svc.id]
        completed = [t for t in svc_tokens if t.status == "completed"]
        avg_wait = _compute_avg_wait_minutes(svc_tokens)
        avg_serve = 0.0
        serve_durations = [
            (t.completed_at - t.serving_started_at).total_seconds() / 60.0
            for t in completed
            if t.completed_at and t.serving_started_at and t.completed_at >= t.serving_started_at
        ]
        if serve_durations:
            avg_serve = round(sum(serve_durations) / len(serve_durations), 1)
        service_performance.append(
            {
                "service_id": svc.id,
                "service_name": svc.name,
                "service_code": svc.code,
                "is_active": svc.is_active,
                "total_tokens": len(svc_tokens),
                "completed_tokens": len(completed),
                "skipped_tokens": sum(1 for t in svc_tokens if t.status == "skipped"),
                "cancelled_tokens": sum(
                    1 for t in svc_tokens if t.status == "cancelled"
                ),
                "completion_rate": round(
                    (len(completed) / len(svc_tokens)) * 100, 1
                )
                if svc_tokens
                else 0.0,
                "avg_wait_minutes": avg_wait,
                "avg_serve_minutes": avg_serve,
            }
        )

    status_totals = {}
    for tok in tokens_in_range:
        status_totals[tok.status] = status_totals.get(tok.status, 0) + 1

    return {
        "range": {
            "days": days,
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
        },
        "total_tokens": len(tokens_in_range),
        "avg_wait_minutes": _compute_avg_wait_minutes(tokens_in_range),
        "daily_trend": list(daily_map.values()),
        "status_totals": status_totals,
        "service_performance": service_performance,
    }
