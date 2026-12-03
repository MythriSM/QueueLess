import os
import sys
import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, BACKEND_DIR)

from app import create_app  # noqa: E402
from config import TestingConfig  # noqa: E402
from extensions import db  # noqa: E402
from models import Service, User  # noqa: E402


@pytest.fixture()
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        admin = User(
            full_name="Test Admin",
            email="admin@test.local",
            role="admin",
            is_active=True,
        )
        admin.set_password("AdminPass123!")
        db.session.add(admin)
        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def register_and_login_customer(client, email: str, name: str = "Jane Doe") -> tuple[str, dict]:
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": name,
            "email": email,
            "phone": "+1-555-0101",
            "password": "CustomerPass123!",
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    return data["access_token"], data["user"]


def login_admin(client) -> str:
    res = client.post(
        "/api/auth/admin/login",
        json={"email": "admin@test.local", "password": "AdminPass123!"},
    )
    assert res.status_code == 200
    return res.get_json()["access_token"]


def test_auth_and_role_guards(client):
    cust_token, user = register_and_login_customer(client, "alice@test.local", "Alice")
    assert user["role"] == "customer"

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Duplicate",
            "email": "alice@test.local",
            "password": "CustomerPass123!",
        },
    )
    assert dup.status_code == 409

    # Customer cannot sign into admin login
    wrong_portal = client.post(
        "/api/auth/admin/login",
        json={"email": "alice@test.local", "password": "CustomerPass123!"},
    )
    assert wrong_portal.status_code == 403

    # Unauthenticated request rejected
    unauth = client.get("/api/customer/dashboard")
    assert unauth.status_code == 401

    # Customer cannot access admin routes
    forbidden = client.get("/api/admin/dashboard", headers=auth_headers(cust_token))
    assert forbidden.status_code == 403


def test_fifo_queue_lifecycle_positions_and_cancellations(client):
    admin_token = login_admin(client)
    c1_token, _ = register_and_login_customer(client, "c1@test.local", "Customer One")
    c2_token, _ = register_and_login_customer(client, "c2@test.local", "Customer Two")
    c3_token, _ = register_and_login_customer(client, "c3@test.local", "Customer Three")

    # Admin creates a service
    svc_res = client.post(
        "/api/admin/services",
        headers=auth_headers(admin_token),
        json={
            "name": "Billing Support",
            "code": "BIL",
            "description": "Billing, receipts, and invoice payments.",
            "average_service_minutes": 10,
        },
    )
    assert svc_res.status_code == 201
    svc_id = svc_res.get_json()["service"]["id"]

    # Three customers join sequentially (FIFO)
    j1 = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(c1_token),
        json={"service_id": svc_id, "notes": "First"},
    )
    assert j1.status_code == 201
    t1 = j1.get_json()["token"]
    assert t1["token_number"] == "BIL-001"
    assert t1["queue_position"] == 1
    assert t1["estimated_wait_minutes"] == 0

    # Duplicate active join for same service blocked with 409
    dup_join = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(c1_token),
        json={"service_id": svc_id},
    )
    assert dup_join.status_code == 409

    j2 = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(c2_token),
        json={"service_id": svc_id},
    )
    t2 = j2.get_json()["token"]
    assert t2["token_number"] == "BIL-002"
    assert t2["queue_position"] == 2
    assert t2["customers_ahead"] == 1
    assert t2["estimated_wait_minutes"] == 10

    j3 = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(c3_token),
        json={"service_id": svc_id},
    )
    t3 = j3.get_json()["token"]
    assert t3["token_number"] == "BIL-003"
    assert t3["queue_position"] == 3
    assert t3["customers_ahead"] == 2
    assert t3["estimated_wait_minutes"] == 20

    # Customer 2 cancels; Customer 3's position & wait time recalculate
    cancel_res = client.post(
        f"/api/customer/tokens/{t2['id']}/cancel",
        headers=auth_headers(c2_token),
    )
    assert cancel_res.status_code == 200
    assert cancel_res.get_json()["token"]["status"] == "cancelled"

    t3_updated = client.get(
        f"/api/customer/tokens/{t3['id']}",
        headers=auth_headers(c3_token),
    ).get_json()["token"]
    assert t3_updated["queue_position"] == 2
    assert t3_updated["customers_ahead"] == 1
    assert t3_updated["estimated_wait_minutes"] == 10

    # Admin calls next (must be BIL-001, FIFO)
    queue_id = t1["queue_id"]
    call1 = client.post(
        f"/api/admin/queues/{queue_id}/call-next",
        headers=auth_headers(admin_token),
    )
    assert call1.status_code == 200
    assert call1.get_json()["token"]["token_number"] == "BIL-001"
    assert call1.get_json()["token"]["status"] == "called"

    # Calling next while BIL-001 is still called/serving returns 409
    call_blocked = client.post(
        f"/api/admin/queues/{queue_id}/call-next",
        headers=auth_headers(admin_token),
    )
    assert call_blocked.status_code == 409

    # Mark serving -> completed
    serve1 = client.post(
        f"/api/admin/tokens/{t1['id']}/serve",
        headers=auth_headers(admin_token),
    )
    assert serve1.status_code == 200
    assert serve1.get_json()["token"]["status"] == "serving"

    # Customer cannot cancel once serving
    late_cancel = client.post(
        f"/api/customer/tokens/{t1['id']}/cancel",
        headers=auth_headers(c1_token),
    )
    assert late_cancel.status_code == 409

    comp1 = client.post(
        f"/api/admin/tokens/{t1['id']}/complete",
        headers=auth_headers(admin_token),
    )
    assert comp1.status_code == 200
    assert comp1.get_json()["token"]["status"] == "completed"

    # Admin calls next -> skips cancelled BIL-002 and calls BIL-003!
    call2 = client.post(
        f"/api/admin/queues/{queue_id}/call-next",
        headers=auth_headers(admin_token),
    )
    assert call2.status_code == 200
    assert call2.get_json()["token"]["token_number"] == "BIL-003"

    # Admin skips BIL-003; queue becomes empty
    skip3 = client.post(
        f"/api/admin/tokens/{t3['id']}/skip",
        headers=auth_headers(admin_token),
    )
    assert skip3.status_code == 200
    assert skip3.get_json()["token"]["status"] == "skipped"

    # Admin dashboard & analytics reflect real DB counts
    dash = client.get(
        "/api/admin/dashboard", headers=auth_headers(admin_token)
    ).get_json()
    assert dash["kpis"]["total_customers"] == 3
    assert dash["kpis"]["completed_tokens"] == 1
    assert dash["kpis"]["waiting_customers"] == 0

    analytics = client.get(
        "/api/admin/analytics?days=7", headers=auth_headers(admin_token)
    ).get_json()
    assert analytics["total_tokens"] == 3


def test_service_controls_customer_management_and_profile_updates(client):
    admin_token = login_admin(client)
    cust_token, user = register_and_login_customer(client, "bob@test.local", "Bob Smith")

    # Public health & services endpoints
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/services").status_code == 200

    # Create two services
    s1 = client.post(
        "/api/admin/services",
        headers=auth_headers(admin_token),
        json={
            "name": "Document Check",
            "code": "DOC",
            "description": "Verification of official documents.",
            "average_service_minutes": 10,
        },
    ).get_json()["service"]
    s2 = client.post(
        "/api/admin/services",
        headers=auth_headers(admin_token),
        json={
            "name": "Temporary Desk",
            "code": "TMP",
            "description": "Temporary service for testing hard delete.",
            "average_service_minutes": 5,
        },
    ).get_json()["service"]

    # Hard delete unused service succeeds
    del_unused = client.delete(
        f"/api/admin/services/{s2['id']}?hard=true",
        headers=auth_headers(admin_token),
    )
    assert del_unused.status_code == 200
    assert del_unused.get_json()["deleted"] is True

    # Join DOC queue and check recalculation when service average duration changes
    tok1 = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(cust_token),
        json={"service_id": s1["id"]},
    ).get_json()["token"]
    c2_token, _ = register_and_login_customer(client, "cara@test.local", "Cara Jones")
    tok2 = client.post(
        "/api/customer/queues/join",
        headers=auth_headers(c2_token),
        json={"service_id": s1["id"]},
    ).get_json()["token"]
    assert tok2["estimated_wait_minutes"] == 10

    # Admin updates service duration to 15 min -> waiting token #2 wait becomes 15 min
    upd_svc = client.put(
        f"/api/admin/services/{s1['id']}",
        headers=auth_headers(admin_token),
        json={"average_service_minutes": 15},
    )
    assert upd_svc.status_code == 200
    tok2_after = client.get(
        f"/api/customer/tokens/{tok2['id']}",
        headers=auth_headers(c2_token),
    ).get_json()["token"]
    assert tok2_after["estimated_wait_minutes"] == 15

    # Deleting service with tokens deactivates instead of failing
    del_used = client.delete(
        f"/api/admin/services/{s1['id']}?hard=true",
        headers=auth_headers(admin_token),
    )
    assert del_used.status_code == 200
    assert del_used.get_json()["deleted"] is False

    # Customer profile & password update
    prof_res = client.put(
        "/api/auth/profile",
        headers=auth_headers(cust_token),
        json={
            "full_name": "Robert Smith",
            "current_password": "CustomerPass123!",
            "new_password": "NewPassword456!",
        },
    )
    assert prof_res.status_code == 200
    assert prof_res.get_json()["user"]["full_name"] == "Robert Smith"

    assert (
        client.post(
            "/api/auth/login",
            json={"email": "bob@test.local", "password": "CustomerPass123!"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "bob@test.local", "password": "NewPassword456!"},
        ).status_code
        == 200
    )

    # Admin customer search & deactivation
    custs = client.get(
        "/api/admin/customers?q=robert", headers=auth_headers(admin_token)
    ).get_json()["customers"]
    assert len(custs) == 1
    deact = client.patch(
        f"/api/admin/customers/{user['id']}/status",
        headers=auth_headers(admin_token),
        json={"is_active": False},
    )
    assert deact.status_code == 200
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "bob@test.local", "password": "NewPassword456!"},
        ).status_code
        == 403
    )
