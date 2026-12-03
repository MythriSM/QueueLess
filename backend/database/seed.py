import argparse
import os
import sys
from datetime import timedelta
from dotenv import load_dotenv

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, BACKEND_DIR)
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from app import create_app  # noqa: E402
from extensions import db  # noqa: E402
from models import Queue, QueueToken, Service, User  # noqa: E402
from models.user import utcnow  # noqa: E402
from services.queue_service import (  # noqa: E402
    get_operating_date,
    get_or_create_today_queue,
    recalculate_queue_wait_times,
)


def seed_data(admin_password: str, customer_password: str) -> None:
    app = create_app()
    with app.app_context():
        admin_email = os.getenv("SEED_ADMIN_EMAIL", "admin@queueless.local").strip().lower()
        admin_name = os.getenv("SEED_ADMIN_NAME", "QueueLess Administrator").strip()

        admin = User.query.filter_by(email=admin_email).first()
        if not admin:
            admin = User(
                full_name=admin_name,
                email=admin_email,
                phone="+1-555-0100",
                role="admin",
                is_active=True,
            )
            admin.set_password(admin_password)
            db.session.add(admin)

        sample_customers = [
            ("Aarav Sharma", "aarav.sharma@example.com", "+1-555-0141"),
            ("Maya Lin", "maya.lin@example.com", "+1-555-0142"),
            ("Daniel Brooks", "daniel.brooks@example.com", "+1-555-0143"),
            ("Sofia Alvarez", "sofia.alvarez@example.com", "+1-555-0144"),
        ]
        customer_objs = []
        for name, email, phone in sample_customers:
            cust = User.query.filter_by(email=email).first()
            if not cust:
                cust = User(
                    full_name=name,
                    email=email,
                    phone=phone,
                    role="customer",
                    is_active=True,
                )
                cust.set_password(customer_password)
                db.session.add(cust)
            customer_objs.append(cust)

        default_services = [
            {
                "name": "General Inquiries",
                "code": "GEN",
                "description": "General front-desk assistance, account questions, and information verification.",
                "average_service_minutes": 8,
                "max_daily_tokens": 150,
            },
            {
                "name": "Billing & Payments",
                "code": "BIL",
                "description": "Invoice settlement, payment adjustments, receipts, and refund processing.",
                "average_service_minutes": 10,
                "max_daily_tokens": 120,
            },
            {
                "name": "Document Verification",
                "code": "DOC",
                "description": "Identity checks, form notarization, and official document submission.",
                "average_service_minutes": 12,
                "max_daily_tokens": 100,
            },
            {
                "name": "Technical Support",
                "code": "SUP",
                "description": "Device troubleshooting, portal access recovery, and service configuration.",
                "average_service_minutes": 15,
                "max_daily_tokens": 80,
            },
        ]

        service_objs = []
        for svc_data in default_services:
            svc = Service.query.filter_by(code=svc_data["code"]).first()
            if not svc:
                svc = Service(**svc_data, is_active=True, is_accepting_tokens=True)
                db.session.add(svc)
            service_objs.append(svc)

        db.session.flush()

        # Create today's queues and seed sample tokens only if today has no tokens yet
        op_date = get_operating_date()
        existing_today_tokens = QueueToken.query.filter_by(operating_date=op_date).count()
        if existing_today_tokens == 0 and service_objs and customer_objs:
            gen_queue = get_or_create_today_queue(service_objs[0].id, op_date)
            bil_queue = get_or_create_today_queue(service_objs[1].id, op_date)
            get_or_create_today_queue(service_objs[2].id, op_date)
            get_or_create_today_queue(service_objs[3].id, op_date)

            now = utcnow()
            # Completed token earlier today in GEN
            t1 = QueueToken(
                queue_id=gen_queue.id,
                service_id=service_objs[0].id,
                customer_id=customer_objs[0].id,
                operating_date=op_date,
                sequence_number=1,
                token_number="GEN-001",
                status="completed",
                notes="Address update request",
                estimated_wait_minutes=0,
                joined_at=now - timedelta(minutes=32),
                called_at=now - timedelta(minutes=26),
                serving_started_at=now - timedelta(minutes=25),
                completed_at=now - timedelta(minutes=17),
            )
            # Serving token in GEN
            t2 = QueueToken(
                queue_id=gen_queue.id,
                service_id=service_objs[0].id,
                customer_id=customer_objs[1].id,
                operating_date=op_date,
                sequence_number=2,
                token_number="GEN-002",
                status="serving",
                notes="Membership renewal",
                estimated_wait_minutes=0,
                joined_at=now - timedelta(minutes=18),
                called_at=now - timedelta(minutes=8),
                serving_started_at=now - timedelta(minutes=6),
            )
            # Waiting token in GEN
            t3 = QueueToken(
                queue_id=gen_queue.id,
                service_id=service_objs[0].id,
                customer_id=customer_objs[2].id,
                operating_date=op_date,
                sequence_number=3,
                token_number="GEN-003",
                status="waiting",
                notes="Account inquiry",
                estimated_wait_minutes=8,
                joined_at=now - timedelta(minutes=5),
            )
            gen_queue.last_token_seq = 3
            db.session.add_all([t1, t2, t3])
            db.session.flush()
            gen_queue.current_serving_token_id = t2.id
            recalculate_queue_wait_times(gen_queue.id)

            # Waiting token in BIL
            b1 = QueueToken(
                queue_id=bil_queue.id,
                service_id=service_objs[1].id,
                customer_id=customer_objs[3].id,
                operating_date=op_date,
                sequence_number=1,
                token_number="BIL-001",
                status="waiting",
                notes="Invoice clarification",
                estimated_wait_minutes=0,
                joined_at=now - timedelta(minutes=3),
            )
            bil_queue.last_token_seq = 1
            db.session.add(b1)
            recalculate_queue_wait_times(bil_queue.id)

        db.session.commit()
        print("Database seeded successfully.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed QueueLess database")
    parser.add_argument(
        "--admin-password",
        default=os.getenv("SEED_ADMIN_PASSWORD"),
        help="Password for the seeded administrator account (or set SEED_ADMIN_PASSWORD in .env)",
    )
    parser.add_argument(
        "--customer-password",
        default=os.getenv("SEED_CUSTOMER_PASSWORD"),
        help="Password for seeded demo customer accounts (or set SEED_CUSTOMER_PASSWORD in .env)",
    )
    args = parser.parse_args()

    if not args.admin_password or not args.customer_password:
        print(
            "Error: Set SEED_ADMIN_PASSWORD and SEED_CUSTOMER_PASSWORD in .env "
            "or pass --admin-password and --customer-password.",
            file=sys.stderr,
        )
        sys.exit(1)

    seed_data(args.admin_password, args.customer_password)
