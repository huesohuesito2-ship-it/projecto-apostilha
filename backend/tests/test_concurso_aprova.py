"""Backend tests for ConcursoAprova API."""
import os
import io
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://email-dispatch-app--9jke99vo.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@concursoaprova.com.br"
ADMIN_PASSWORD = "Admin@2026!"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(session):
    r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert data["user"]["role"] == "admin"
    return data["token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def user1(session):
    email = f"test_u1_{uuid.uuid4().hex[:8]}@example.com"
    r = session.post(f"{API}/auth/register", json={"name": "Test U1", "email": email, "password": "SenhaForte1!"})
    assert r.status_code == 200, r.text
    data = r.json()
    return {"email": email, "token": data["token"], "id": data["user"]["id"]}


@pytest.fixture(scope="session")
def user2(session):
    email = f"test_u2_{uuid.uuid4().hex[:8]}@example.com"
    r = session.post(f"{API}/auth/register", json={"name": "Test U2", "email": email, "password": "SenhaForte1!"})
    assert r.status_code == 200, r.text
    data = r.json()
    return {"email": email, "token": data["token"], "id": data["user"]["id"]}


def _h(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ---------- Health & Public ----------
class TestHealthAndPublic:
    def test_root(self, session):
        r = requests.get(f"{API}/")
        assert r.status_code == 200
        d = r.json()
        assert d["service"] == "ConcursoAprova API"
        assert d["status"] == "ok"

    def test_list_apostilas(self):
        r = requests.get(f"{API}/apostilas")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert len(items) >= 6
        sample = items[0]
        for f in ("id", "title", "organization", "price"):
            assert f in sample

    def test_get_apostila_detail(self):
        items = requests.get(f"{API}/apostilas").json()
        aid = items[0]["id"]
        r = requests.get(f"{API}/apostilas/{aid}")
        assert r.status_code == 200
        assert r.json()["id"] == aid

    def test_get_apostila_404(self):
        r = requests.get(f"{API}/apostilas/nonexistent-{uuid.uuid4()}")
        assert r.status_code == 404

    def test_organizations(self):
        r = requests.get(f"{API}/organizations")
        assert r.status_code == 200
        orgs = r.json()
        assert isinstance(orgs, list)
        assert len(orgs) >= 1
        assert "organization" in orgs[0] and "count" in orgs[0]


# ---------- Auth ----------
class TestAuth:
    def test_register_returns_token_and_user(self, session):
        email = f"test_reg_{uuid.uuid4().hex[:8]}@example.com"
        r = session.post(f"{API}/auth/register", json={"name": "Reg User", "email": email, "password": "Senha123"})
        assert r.status_code == 200
        d = r.json()
        assert "token" in d
        assert d["user"]["email"] == email
        assert d["user"]["role"] == "user"

    def test_register_duplicate(self, session, user1):
        r = session.post(f"{API}/auth/register", json={"name": "Dup", "email": user1["email"], "password": "Senha123"})
        assert r.status_code == 400

    def test_admin_login(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "admin"

    def test_login_invalid(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_with_token(self, user1):
        r = requests.get(f"{API}/auth/me", headers=_h(user1["token"]))
        assert r.status_code == 200
        assert r.json()["email"] == user1["email"]

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Orders ----------
class TestOrders:
    def test_create_order_pix(self, user1):
        items = requests.get(f"{API}/apostilas").json()
        aid = items[0]["id"]
        r = requests.post(f"{API}/orders", headers=_h(user1["token"]),
                          json={"apostila_id": aid, "payment_method": "pix"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "pending"
        assert d["apostila_id"] == aid
        # MP not configured → mp_error expected
        assert d.get("mp_error") is not None or d.get("pix_qr_code") is not None
        user1["order_id"] = d["id"]
        user1["apostila_id"] = aid

    def test_list_my_orders(self, user1):
        r = requests.get(f"{API}/orders", headers=_h(user1["token"]))
        assert r.status_code == 200
        orders = r.json()
        assert any(o["id"] == user1["order_id"] for o in orders)

    def test_get_own_order(self, user1):
        r = requests.get(f"{API}/orders/{user1['order_id']}", headers=_h(user1["token"]))
        assert r.status_code == 200
        assert r.json()["id"] == user1["order_id"]

    def test_user2_cannot_see_user1_order(self, user1, user2):
        r = requests.get(f"{API}/orders/{user1['order_id']}", headers=_h(user2["token"]))
        assert r.status_code == 403

    def test_pdf_access_denied_without_approval(self, user1):
        r = requests.get(f"{API}/files/pdf/{user1['apostila_id']}", headers=_h(user1["token"]))
        assert r.status_code == 403


# ---------- Admin ----------
class TestAdmin:
    def test_dashboard(self, admin_headers):
        r = requests.get(f"{API}/admin/dashboard", headers=admin_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ("total_users", "total_apostilas", "total_orders", "revenue"):
            assert k in d

    def test_admin_list_apostilas(self, admin_headers):
        r = requests.get(f"{API}/admin/apostilas", headers=admin_headers)
        assert r.status_code == 200
        assert len(r.json()) >= 6

    def test_admin_create_update_delete_apostila(self, admin_headers):
        # Create
        payload = {
            "title": "TEST_Apostila",
            "subtitle": "test",
            "organization": "TEST-ORG",
            "role_target": "Tester",
            "description": "Apostila criada via teste",
            "summary": ["Tópico 1"],
            "pages": 10,
            "price": 9.90,
            "is_published": True,
        }
        r = requests.post(f"{API}/admin/apostilas", headers=admin_headers, json=payload)
        assert r.status_code == 200, r.text
        created = r.json()
        aid = created["id"]
        assert created["title"] == "TEST_Apostila"

        # Update
        payload["title"] = "TEST_Apostila_Updated"
        payload["price"] = 19.90
        r = requests.put(f"{API}/admin/apostilas/{aid}", headers=admin_headers, json=payload)
        assert r.status_code == 200
        assert r.json()["title"] == "TEST_Apostila_Updated"
        assert r.json()["price"] == 19.90

        # Verify via GET
        r = requests.get(f"{API}/apostilas/{aid}")
        assert r.status_code == 200
        assert r.json()["title"] == "TEST_Apostila_Updated"

        # Upload PDF (multipart)
        pdf_bytes = b"%PDF-1.4\n% test pdf\n"
        files = {"file": ("test.pdf", pdf_bytes, "application/pdf")}
        headers_no_ct = {"Authorization": admin_headers["Authorization"]}
        r = requests.post(f"{API}/admin/apostilas/{aid}/upload-pdf", headers=headers_no_ct, files=files)
        assert r.status_code == 200, r.text
        assert r.json()["ok"] is True

        # Upload cover
        img_bytes = b"\x89PNG\r\n\x1a\n" + b"0" * 50
        files = {"file": ("cover.png", img_bytes, "image/png")}
        r = requests.post(f"{API}/admin/apostilas/{aid}/upload-cover", headers=headers_no_ct, files=files)
        assert r.status_code == 200, r.text
        assert "cover_url" in r.json()

        # Delete
        r = requests.delete(f"{API}/admin/apostilas/{aid}", headers=admin_headers)
        assert r.status_code == 200
        # Verify deletion
        r = requests.get(f"{API}/apostilas/{aid}")
        assert r.status_code == 404

    def test_admin_orders_and_approve_reject(self, admin_headers, user1):
        # Need a fresh order for user1 to approve
        items = requests.get(f"{API}/apostilas").json()
        aid_other = next((i["id"] for i in items if i["id"] != user1.get("apostila_id")), items[0]["id"])
        r = requests.post(f"{API}/orders", headers=_h(user1["token"]),
                          json={"apostila_id": aid_other, "payment_method": "pix"})
        assert r.status_code == 200
        order_id = r.json()["id"]

        r = requests.get(f"{API}/admin/orders", headers=admin_headers)
        assert r.status_code == 200
        assert any(o["id"] == order_id for o in r.json())

        # Approve
        r = requests.post(f"{API}/admin/orders/{order_id}/approve", headers=admin_headers)
        assert r.status_code == 200

        # Verify status
        r = requests.get(f"{API}/orders/{order_id}", headers=_h(user1["token"]))
        assert r.json()["status"] == "approved"

        # Create another order to reject
        r = requests.post(f"{API}/orders", headers=_h(user1["token"]),
                          json={"apostila_id": items[2]["id"], "payment_method": "pix"})
        order_id2 = r.json()["id"]
        r = requests.post(f"{API}/admin/orders/{order_id2}/reject", headers=admin_headers)
        assert r.status_code == 200
        r = requests.get(f"{API}/orders/{order_id2}", headers=_h(user1["token"]))
        assert r.json()["status"] == "rejected"

    def test_admin_users(self, admin_headers):
        r = requests.get(f"{API}/admin/users", headers=admin_headers)
        assert r.status_code == 200
        users = r.json()
        # Ensure password_hash not exposed
        for u in users:
            assert "password_hash" not in u

    def test_mp_config_get_and_set(self, admin_headers):
        r = requests.get(f"{API}/admin/mp-config", headers=admin_headers)
        assert r.status_code == 200
        # Set dummy config
        payload = {"access_token": "TEST-DUMMY-TOKEN", "public_key": "TEST-PUB", "account_label": "TestLabel"}
        r = requests.put(f"{API}/admin/mp-config", headers=admin_headers, json=payload)
        assert r.status_code == 200
        # Verify persisted
        r = requests.get(f"{API}/admin/mp-config", headers=admin_headers)
        assert r.status_code == 200
        cfg = r.json()
        assert cfg["configured"] is True
        assert cfg["access_token"] == "TEST-DUMMY-TOKEN"

    def test_user_cannot_access_admin(self, user1):
        endpoints = [
            ("GET", "/admin/dashboard"),
            ("GET", "/admin/apostilas"),
            ("GET", "/admin/orders"),
            ("GET", "/admin/users"),
            ("GET", "/admin/mp-config"),
        ]
        for method, ep in endpoints:
            r = requests.request(method, f"{API}{ep}", headers=_h(user1["token"]))
            assert r.status_code == 403, f"{ep} should be 403 for user, got {r.status_code}"


# ---------- Webhook ----------
class TestWebhook:
    def test_webhook_empty_payload(self):
        r = requests.post(f"{API}/webhooks/mercadopago", json={})
        assert r.status_code == 200

    def test_webhook_no_body(self):
        r = requests.post(f"{API}/webhooks/mercadopago")
        assert r.status_code == 200
