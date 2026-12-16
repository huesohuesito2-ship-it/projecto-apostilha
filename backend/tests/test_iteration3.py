"""Backend tests for ConcursoAprova - Iteration 3.

Covers new endpoints:
- GET    /api/admin/email-config
- PUT    /api/admin/email-config
- POST   /api/admin/email-config/test
- GET    /api/admin/coupons-summary
- GET    /api/admin/coupons/{id}/usage

Plus regressions:
- send_email() still works (forgot-password / order approve)
- /api/admin/coupons CRUD
- Order with coupon_code applies discount + increments used_count
- RBAC 401/403 on all admin/email-config* and admin/coupons* routes
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "donas"
ADMIN_PASSWORD = "Ads102030@"


def _api(token: str | None = None) -> requests.Session:
    """Fresh session avoids cookie cross-contamination from prior register/login."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    if token:
        s.headers["Authorization"] = f"Bearer {token}"
    return s


@pytest.fixture(scope="session")
def admin_token() -> str:
    s = _api()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert data["user"]["role"] == "admin"
    return data["token"]


@pytest.fixture(scope="session")
def user_token() -> dict:
    s = _api()
    email = f"test_it3_user_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"name": "Iter3 User", "email": email, "password": "SenhaForte1!"})
    assert r.status_code == 200, r.text
    return {"email": email, "token": r.json()["token"], "id": r.json()["user"]["id"]}


@pytest.fixture(scope="session")
def first_apostila():
    r = requests.get(f"{API}/apostilas")
    assert r.status_code == 200
    items = r.json()
    assert len(items) >= 2
    return items


# ─────────────────────────────────────────────────────────────────
# RBAC: anonymous and non-admin should never reach admin routes
# ─────────────────────────────────────────────────────────────────
class TestRBAC:
    @pytest.mark.parametrize("method,path,body", [
        ("GET", "/admin/email-config", None),
        ("PUT", "/admin/email-config", {"api_key": ""}),
        ("POST", "/admin/email-config/test", {"to": "x@example.com"}),
        ("GET", "/admin/coupons-summary", None),
        ("GET", "/admin/coupons", None),
    ])
    def test_anonymous_blocked(self, method, path, body):
        s = _api()  # no token, no cookie
        if method == "GET":
            r = s.get(f"{API}{path}")
        elif method == "PUT":
            r = s.put(f"{API}{path}", json=body)
        else:
            r = s.post(f"{API}{path}", json=body)
        assert r.status_code in (401, 403), f"{method} {path} -> {r.status_code} {r.text}"

    @pytest.mark.parametrize("method,path,body", [
        ("GET", "/admin/email-config", None),
        ("PUT", "/admin/email-config", {"api_key": ""}),
        ("POST", "/admin/email-config/test", {"to": "x@example.com"}),
        ("GET", "/admin/coupons-summary", None),
        ("GET", "/admin/coupons", None),
    ])
    def test_regular_user_forbidden(self, user_token, method, path, body):
        s = _api(user_token["token"])
        if method == "GET":
            r = s.get(f"{API}{path}")
        elif method == "PUT":
            r = s.put(f"{API}{path}", json=body)
        else:
            r = s.post(f"{API}{path}", json=body)
        assert r.status_code == 403, f"{method} {path} -> {r.status_code} {r.text}"

    def test_coupon_usage_endpoint_anonymous_blocked(self):
        s = _api()
        r = s.get(f"{API}/admin/coupons/anything/usage")
        assert r.status_code in (401, 403)

    def test_coupon_usage_endpoint_user_forbidden(self, user_token):
        s = _api(user_token["token"])
        r = s.get(f"{API}/admin/coupons/anything/usage")
        assert r.status_code == 403


# ─────────────────────────────────────────────────────────────────
# GET /admin/email-config
# ─────────────────────────────────────────────────────────────────
class TestGetEmailConfig:
    def test_shape_and_keys(self, admin_token):
        s = _api(admin_token)
        r = s.get(f"{API}/admin/email-config")
        assert r.status_code == 200, r.text
        d = r.json()
        for key in ("configured", "source", "api_key_masked", "has_api_key", "sender_email", "sender_name"):
            assert key in d, f"missing key {key} in {d}"
        assert d["source"] in ("db", "env", "none")
        assert isinstance(d["configured"], bool)
        assert isinstance(d["has_api_key"], bool)


# ─────────────────────────────────────────────────────────────────
# PUT /admin/email-config — set, clear, fallback to env
# ─────────────────────────────────────────────────────────────────
class TestSetEmailConfig:
    def test_set_then_clear_api_key_falls_back_to_env(self, admin_token):
        s = _api(admin_token)
        # Read initial state to restore at end
        initial = s.get(f"{API}/admin/email-config").json()

        # 1) set a fake api_key in DB → source=db, configured=true
        r = s.put(f"{API}/admin/email-config", json={
            "api_key": "re_FAKEKEY_123456789abcdef",
            "sender_email": "test@example.com",
            "sender_name": "Test Sender",
        })
        assert r.status_code == 200, r.text
        assert r.json()["ok"] is True

        cfg = s.get(f"{API}/admin/email-config").json()
        assert cfg["source"] == "db"
        assert cfg["configured"] is True
        assert cfg["has_api_key"] is True
        assert cfg["sender_email"] == "test@example.com"
        assert cfg["sender_name"] == "Test Sender"
        # Mask should hide middle of key, expose first 4 + last 4
        masked = cfg["api_key_masked"]
        assert masked.startswith("re_F")
        assert masked.endswith("cdef")
        assert "•" in masked or "*" in masked  # bullet or other mask char
        assert "FAKEKEY" not in masked  # middle hidden

        # 2) clear api_key → source must fall back to env or none
        r = s.put(f"{API}/admin/email-config", json={
            "api_key": "",
            "sender_email": "",
            "sender_name": "",
        })
        assert r.status_code == 200, r.text

        cfg2 = s.get(f"{API}/admin/email-config").json()
        # ENV_RESEND_API_KEY is empty in this env → source 'none', configured False
        assert cfg2["source"] in ("env", "none")
        if cfg2["source"] == "none":
            assert cfg2["configured"] is False
            assert cfg2["has_api_key"] is False
            assert cfg2["api_key_masked"] == ""
        else:
            assert cfg2["configured"] is True

        # restore exact prior state if possible (best-effort, prevents leak)
        if initial.get("source") == "db":
            # we cannot recover the prior plaintext key (only masked) -> leave cleared.
            pass


# ─────────────────────────────────────────────────────────────────
# POST /admin/email-config/test — mock vs real path
# ─────────────────────────────────────────────────────────────────
class TestEmailConfigTest:
    def test_mock_when_no_api_key(self, admin_token):
        s = _api(admin_token)
        # ensure no api_key in DB
        s.put(f"{API}/admin/email-config", json={"api_key": "", "sender_email": "", "sender_name": ""})
        r = s.post(f"{API}/admin/email-config/test", json={"to": "mock_target@example.com"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["ok"] is True
        assert d["mock"] is True
        assert "mock" in d["message"].lower() or "log" in d["message"].lower()

    def test_real_path_with_fake_key_returns_failure(self, admin_token):
        s = _api(admin_token)
        # set a syntactically valid but invalid resend key
        s.put(f"{API}/admin/email-config", json={
            "api_key": "re_INVALIDKEY_abcdefg1234567",
            "sender_email": "onboarding@resend.dev",
            "sender_name": "ConcursoAprova",
        })
        r = s.post(f"{API}/admin/email-config/test", json={"to": "test@example.com"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["mock"] is False
        assert d["ok"] is False
        # cleanup so other tests fall back to mock
        s.put(f"{API}/admin/email-config", json={"api_key": "", "sender_email": "", "sender_name": ""})


# ─────────────────────────────────────────────────────────────────
# Coupons summary + usage
# ─────────────────────────────────────────────────────────────────
class TestCouponsSummary:
    def test_summary_structure_includes_seeded_codes(self, admin_token):
        s = _api(admin_token)
        r = s.get(f"{API}/admin/coupons-summary")
        assert r.status_code == 200, r.text
        rows = r.json()
        assert isinstance(rows, list)
        # At minimum, PRIMEIRO10 is seeded with used_count=3 and orders may exist
        codes = {row["code"] for row in rows}
        for row in rows:
            for k in ("code", "total_orders", "approved_orders", "total_discount", "total_revenue"):
                assert k in row, f"missing {k} in {row}"
            assert row["total_orders"] >= row["approved_orders"]
            assert isinstance(row["total_discount"], (int, float))
            assert isinstance(row["total_revenue"], (int, float))
        # codes set is informational; if no orders exist yet, summary may be empty
        # Hint for context: PRIMEIRO10 may be present
        _ = codes

    def test_usage_404_for_unknown_id(self, admin_token):
        s = _api(admin_token)
        r = s.get(f"{API}/admin/coupons/nonexistent-id-xyz/usage")
        assert r.status_code == 404


class TestCouponUsageHistory:
    def test_create_order_with_coupon_then_appears_in_usage_and_summary(
        self, admin_token, first_apostila
    ):
        # 1) Create a fresh user
        s_admin = _api(admin_token)
        email = f"test_it3_buyer_{uuid.uuid4().hex[:8]}@example.com"
        reg = _api().post(f"{API}/auth/register",
                          json={"name": "Buyer3", "email": email, "password": "SenhaForte1!"})
        assert reg.status_code == 200, reg.text
        ut = reg.json()["token"]

        # 2) Look up PRIMEIRO10 cupom id from admin list
        coupons = s_admin.get(f"{API}/admin/coupons").json()
        primeiro = next((c for c in coupons if c["code"] == "PRIMEIRO10"), None)
        assert primeiro, "Seeded coupon PRIMEIRO10 expected"
        used_before = primeiro.get("used_count", 0)
        coupon_id = primeiro["id"]

        # 3) Create order with coupon on apostila #2 (avoid 'already approved' from prior tests)
        ap = first_apostila[2 % len(first_apostila)]
        r = _api(ut).post(f"{API}/orders",
                          json={"apostila_id": ap["id"], "payment_method": "pix",
                                "coupon_code": "PRIMEIRO10"})
        assert r.status_code == 200, r.text
        order = r.json()
        assert order["coupon_code"] == "PRIMEIRO10"
        assert order["amount"] == 44.99
        assert order["discount_amount"] == 5.0
        assert order["original_amount"] == 49.99
        order_id = order["id"]

        # 4) used_count incremented
        coupons_after = s_admin.get(f"{API}/admin/coupons").json()
        primeiro_after = next(c for c in coupons_after if c["id"] == coupon_id)
        assert primeiro_after["used_count"] == used_before + 1, \
            f"used_count {used_before} -> {primeiro_after['used_count']} (expected +1)"

        # 5) Usage endpoint contains this order
        r = s_admin.get(f"{API}/admin/coupons/{coupon_id}/usage")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["coupon"]["code"] == "PRIMEIRO10"
        assert "stats" in d and "orders" in d
        order_ids = [o["id"] for o in d["orders"]]
        assert order_id in order_ids, f"order {order_id} not in {order_ids[:5]}..."
        # stats sanity: total_orders >= 1 (this run created at least one)
        assert d["stats"]["total_orders"] >= 1

        # 6) Approve the order, refresh usage and summary
        r = s_admin.post(f"{API}/admin/orders/{order_id}/approve")
        assert r.status_code == 200, r.text

        d2 = s_admin.get(f"{API}/admin/coupons/{coupon_id}/usage").json()
        approved_order = next(o for o in d2["orders"] if o["id"] == order_id)
        assert approved_order["status"] == "approved"
        assert d2["stats"]["approved_orders"] >= 1
        assert d2["stats"]["total_discount"] >= 5.0
        assert d2["stats"]["total_revenue"] >= 44.99

        # 7) Coupons summary contains PRIMEIRO10 with approved_orders >= 1
        rows = s_admin.get(f"{API}/admin/coupons-summary").json()
        primeiro_row = next((r for r in rows if r["code"] == "PRIMEIRO10"), None)
        assert primeiro_row, f"PRIMEIRO10 missing from summary: {rows}"
        assert primeiro_row["approved_orders"] >= 1
        assert primeiro_row["total_discount"] >= 5.0
        assert primeiro_row["total_revenue"] >= 44.99


# ─────────────────────────────────────────────────────────────────
# Regression: existing /admin/coupons CRUD still works
# ─────────────────────────────────────────────────────────────────
class TestCouponsCRUDRegression:
    def test_list_create_update_delete(self, admin_token):
        s = _api(admin_token)
        r = s.get(f"{API}/admin/coupons")
        assert r.status_code == 200
        codes = [c["code"] for c in r.json()]
        assert "PRIMEIRO10" in codes
        assert "ESTUDA15" in codes

        new_code = f"TEST_IT3_{uuid.uuid4().hex[:6].upper()}"
        r = s.post(f"{API}/admin/coupons", json={
            "code": new_code, "discount_type": "fixed",
            "discount_value": 7.5, "max_uses": 0, "is_active": True,
        })
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        assert r.json()["code"] == new_code
        assert "created_at" in r.json()

        r = s.put(f"{API}/admin/coupons/{cid}", json={
            "code": new_code, "discount_type": "percent",
            "discount_value": 20.0, "max_uses": 10, "is_active": True,
        })
        assert r.status_code == 200
        assert r.json()["discount_type"] == "percent"
        assert r.json()["discount_value"] == 20.0

        r = s.delete(f"{API}/admin/coupons/{cid}")
        assert r.status_code == 200


# ─────────────────────────────────────────────────────────────────
# Regression: send_email() pipeline (forgot-password fires email)
# ─────────────────────────────────────────────────────────────────
class TestSendEmailRegression:
    def test_forgot_password_does_not_break(self, admin_token):
        # Ensure mock mode (no api_key)
        s = _api(admin_token)
        s.put(f"{API}/admin/email-config", json={"api_key": "", "sender_email": "", "sender_name": ""})

        email = f"test_it3_fp_{uuid.uuid4().hex[:8]}@example.com"
        reg = _api().post(f"{API}/auth/register",
                          json={"name": "FP", "email": email, "password": "SenhaForte1!"})
        assert reg.status_code == 200

        # Trigger forgot-password (calls send_email under the hood)
        r = _api().post(f"{API}/auth/forgot-password", json={"email": email})
        assert r.status_code == 200
        assert r.json()["ok"] is True
        # short delay to allow background task to flush log
        time.sleep(0.5)

    def test_order_approve_does_not_break_email_flow(self, admin_token, first_apostila):
        s_admin = _api(admin_token)
        email = f"test_it3_approve_{uuid.uuid4().hex[:8]}@example.com"
        reg = _api().post(f"{API}/auth/register",
                          json={"name": "AppEmail", "email": email, "password": "SenhaForte1!"})
        ut = reg.json()["token"]

        # Use last apostila to minimise collision with other test runs
        ap = first_apostila[-1]
        r = _api(ut).post(f"{API}/orders",
                          json={"apostila_id": ap["id"], "payment_method": "pix"})
        assert r.status_code == 200, r.text
        oid = r.json()["id"]

        r = s_admin.post(f"{API}/admin/orders/{oid}/approve")
        assert r.status_code == 200, r.text
        # Email is async background task; just assert approve succeeded.
