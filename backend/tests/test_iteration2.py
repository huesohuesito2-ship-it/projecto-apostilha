"""Backend tests for ConcursoAprova - Iteration 2 features.

Covers:
- Apostilas: price 49.99 + rating_avg/rating_count fields
- Coupons: validate (success/404/percent), CRUD admin, dup code, order with coupon
- Auth: forgot-password, reset-password (valid/invalid/reuse)
- Reviews: list (public), create gating (auth/owner/buyer), upsert
- Admin: list/delete reviews, list/CRUD coupons
- Files: PDF gating with watermark (file size grows after upload)
- Order approve email mock log
"""
import os
import io
import uuid
import time
import subprocess
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@concursoaprova.com.br"
ADMIN_PASSWORD = "Admin@2026!"


# ---------- Fixtures ----------
def _new_session():
    """Fresh session: avoid cookie cross-contamination between users.

    NOTE: backend's get_current_user prefers the `access_token` cookie OVER the
    Authorization header. Since /auth/register and /auth/login set that cookie,
    a shared requests.Session would silently authenticate as the LAST user that
    logged in, ignoring the Bearer token we attach. Each test/user uses its own
    Session to keep cookies isolated.
    """
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def session():
    return _new_session()


@pytest.fixture(scope="session")
def admin_token():
    s = _new_session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def _h(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def _api(token=None):
    """Return a fresh requests.Session, optionally with Bearer auth header.
    This guarantees no cookie from previous register/login leaks into the call.
    """
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    if token:
        s.headers["Authorization"] = f"Bearer {token}"
    return s


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return _h(admin_token)


@pytest.fixture(scope="session")
def user_a():
    s = _new_session()
    email = f"test_it2_a_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"name": "Iter2 A", "email": email, "password": "SenhaForte1!"})
    assert r.status_code == 200, r.text
    return {"email": email, "password": "SenhaForte1!", "token": r.json()["token"], "id": r.json()["user"]["id"]}


@pytest.fixture(scope="session")
def user_b():
    s = _new_session()
    email = f"test_it2_b_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"name": "Iter2 B", "email": email, "password": "SenhaForte1!"})
    assert r.status_code == 200, r.text
    return {"email": email, "password": "SenhaForte1!", "token": r.json()["token"], "id": r.json()["user"]["id"]}


@pytest.fixture(scope="session")
def first_apostila():
    r = requests.get(f"{API}/apostilas")
    assert r.status_code == 200
    return r.json()[0]


# ---------- Apostilas / Pricing / Rating fields ----------
class TestApostilas:
    def test_all_apostilas_price_and_rating(self, session):
        r = requests.get(f"{API}/apostilas")
        assert r.status_code == 200
        items = r.json()
        assert len(items) == 6
        for a in items:
            assert a["price"] == 49.99, f"{a['title']} price={a['price']}"
            assert "rating_avg" in a
            assert "rating_count" in a
            assert isinstance(a["rating_count"], int)


# ---------- Coupons ----------
class TestCoupons:
    def test_validate_primeiro10(self, session, first_apostila):
        r = requests.post(f"{API}/coupons/validate",
                         json={"code": "PRIMEIRO10", "apostila_id": first_apostila["id"]})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["code"] == "PRIMEIRO10"
        assert d["original_price"] == 49.99
        assert d["final_price"] == 44.99
        assert d["discount_amount"] == 5.0

    def test_validate_estuda15(self, session, first_apostila):
        r = requests.post(f"{API}/coupons/validate",
                         json={"code": "ESTUDA15", "apostila_id": first_apostila["id"]})
        assert r.status_code == 200, r.text
        d = r.json()
        # 15% of 49.99 = 7.4985 -> rounded -> final 49.99 - 7.50 = 42.49
        assert d["final_price"] < 49.99
        assert d["discount_value"] == 15.0

    def test_validate_inexistente(self, session, first_apostila):
        r = requests.post(f"{API}/coupons/validate",
                         json={"code": "NAO_EXISTE_XYZ", "apostila_id": first_apostila["id"]})
        assert r.status_code == 404

    def test_validate_case_insensitive(self, session, first_apostila):
        r = requests.post(f"{API}/coupons/validate",
                         json={"code": "primeiro10", "apostila_id": first_apostila["id"]})
        assert r.status_code == 200


# ---------- Orders with coupon ----------
class TestOrdersWithCoupon:
    def test_order_with_valid_coupon(self, session, user_a, first_apostila):
        r = requests.post(f"{API}/orders",
                         json={"apostila_id": first_apostila["id"], "payment_method": "pix",
                               "coupon_code": "PRIMEIRO10"},
                         headers=_h(user_a["token"]))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["amount"] == 44.99
        assert d["original_amount"] == 49.99
        assert d["discount_amount"] == 5.0
        assert d["coupon_code"] == "PRIMEIRO10"

    def test_order_with_invalid_coupon_does_not_fail(self, session, user_b, first_apostila):
        # Use a 2nd apostila to avoid duplicate-approved conflict
        all_a = requests.get(f"{API}/apostilas").json()
        ap2 = all_a[1]
        r = requests.post(f"{API}/orders",
                         json={"apostila_id": ap2["id"], "payment_method": "pix",
                               "coupon_code": "BOGUS_NOPE"},
                         headers=_h(user_b["token"]))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["amount"] == 49.99
        assert d["coupon_code"] is None
        assert d["discount_amount"] == 0.0


# ---------- Forgot/Reset password ----------
class TestPasswordReset:
    def test_forgot_existing(self, session, user_a):
        r = requests.post(f"{API}/auth/forgot-password", json={"email": user_a["email"]})
        assert r.status_code == 200
        assert r.json()["ok"] is True

    def test_forgot_unknown_no_leak(self, session):
        r = requests.post(f"{API}/auth/forgot-password",
                         json={"email": f"nao_existe_{uuid.uuid4().hex[:6]}@example.com"})
        assert r.status_code == 200
        assert r.json()["ok"] is True

    def _extract_token_from_logs(self, email):
        # tail backend log to extract reset token (RESEND_API_KEY empty -> logged)
        out = subprocess.run(
            ["bash", "-lc", "tail -n 600 /var/log/supervisor/backend.out.log /var/log/supervisor/backend.err.log 2>/dev/null"],
            capture_output=True, text=True, timeout=10,
        ).stdout
        # Find 'Password reset for {email}: {link}'
        token = None
        for line in out.splitlines()[::-1]:
            if email in line and "redefinir-senha?token=" in line:
                token = line.split("redefinir-senha?token=")[-1].strip()
                break
        return token

    def test_reset_with_valid_token_then_invalid_reuse(self, session, user_b):
        # request forgot -> log token
        r = requests.post(f"{API}/auth/forgot-password", json={"email": user_b["email"]})
        assert r.status_code == 200
        time.sleep(0.6)
        token = self._extract_token_from_logs(user_b["email"])
        if not token:
            pytest.skip("Could not extract reset token from logs (env-specific)")
        # use it
        r = requests.post(f"{API}/auth/reset-password",
                         json={"token": token, "new_password": "NovaSenha123!"})
        assert r.status_code == 200, r.text
        # login with new password works
        r2 = requests.post(f"{API}/auth/login",
                          json={"email": user_b["email"], "password": "NovaSenha123!"})
        assert r2.status_code == 200
        # update fixture token
        user_b["token"] = r2.json()["token"]
        user_b["password"] = "NovaSenha123!"
        # reuse same token -> 400
        r3 = requests.post(f"{API}/auth/reset-password",
                          json={"token": token, "new_password": "OutraSenha456!"})
        assert r3.status_code == 400

    def test_reset_invalid_token(self, session):
        r = requests.post(f"{API}/auth/reset-password",
                         json={"token": "totally_bogus_token_xyz", "new_password": "Whatever123!"})
        assert r.status_code == 400


# ---------- Reviews ----------
class TestReviews:
    def test_list_reviews_public(self, session, first_apostila):
        r = requests.get(f"{API}/apostilas/{first_apostila['id']}/reviews")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_review_unauthenticated(self, session, first_apostila):
        r = requests.post(f"{API}/apostilas/{first_apostila['id']}/reviews",
                         json={"rating": 5, "comment": "Excelente"})
        # 401 expected (Não autenticado). FastAPI may surface 403 when no creds at all.
        assert r.status_code in (401, 403)

    def test_create_review_without_purchase_403(self, session, first_apostila):
        # fresh user without orders
        email = f"test_it2_nopurchase_{uuid.uuid4().hex[:8]}@example.com"
        reg = requests.post(f"{API}/auth/register",
                           json={"name": "NoBuy", "email": email, "password": "SenhaForte1!"})
        token = reg.json()["token"]
        r = requests.post(f"{API}/apostilas/{first_apostila['id']}/reviews",
                         json={"rating": 5, "comment": "Ainda não comprei"},
                         headers=_h(token))
        assert r.status_code == 403

    def test_create_review_after_approved_order_then_upsert(self, session, admin_headers, user_a, first_apostila):
        # find user_a's pending order on first_apostila and approve it (created in TestOrdersWithCoupon)
        orders_admin = requests.get(f"{API}/admin/orders", headers=admin_headers).json()
        target = next((o for o in orders_admin
                       if o["user_id"] == user_a["id"] and o["apostila_id"] == first_apostila["id"]), None)
        assert target, "Expected user_a order on first_apostila"
        if target["status"] != "approved":
            r = requests.post(f"{API}/admin/orders/{target['id']}/approve", headers=admin_headers)
            assert r.status_code == 200, r.text

        # post review (first time - create)
        r = requests.post(f"{API}/apostilas/{first_apostila['id']}/reviews",
                         json={"rating": 4, "comment": "Conteúdo bom"},
                         headers=_h(user_a["token"]))
        assert r.status_code == 200, r.text
        rid_first = r.json()["id"]

        # second post by same user → upsert (same id, no duplicate)
        r2 = requests.post(f"{API}/apostilas/{first_apostila['id']}/reviews",
                          json={"rating": 5, "comment": "Mudei de ideia, é ótimo"},
                          headers=_h(user_a["token"]))
        assert r2.status_code == 200
        assert r2.json()["id"] == rid_first
        assert r2.json()["rating"] == 5

        # listing contains exactly one review by this user
        all_reviews = requests.get(f"{API}/apostilas/{first_apostila['id']}/reviews").json()
        mine = [x for x in all_reviews if x.get("user_id") == user_a["id"]]
        assert len(mine) == 1


# ---------- Admin: Coupons CRUD ----------
class TestAdminCoupons:
    def test_list_seeded(self, session, admin_headers):
        r = requests.get(f"{API}/admin/coupons", headers=admin_headers)
        assert r.status_code == 200
        codes = [c["code"] for c in r.json()]
        assert "PRIMEIRO10" in codes
        assert "ESTUDA15" in codes

    def test_create_update_delete_coupon(self, session, admin_headers):
        code = f"TEST_C_{uuid.uuid4().hex[:6].upper()}"
        # create
        r = requests.post(f"{API}/admin/coupons", headers=admin_headers,
                         json={"code": code, "discount_type": "fixed",
                               "discount_value": 5.0, "max_uses": 0, "is_active": True})
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        assert r.json()["code"] == code

        # duplicate
        r = requests.post(f"{API}/admin/coupons", headers=admin_headers,
                         json={"code": code, "discount_type": "fixed",
                               "discount_value": 5.0, "max_uses": 0, "is_active": True})
        assert r.status_code == 400

        # update
        r = requests.put(f"{API}/admin/coupons/{cid}", headers=admin_headers,
                        json={"code": code, "discount_type": "percent",
                              "discount_value": 25.0, "max_uses": 50, "is_active": True})
        assert r.status_code == 200
        assert r.json()["discount_value"] == 25.0
        assert r.json()["discount_type"] == "percent"

        # delete
        r = requests.delete(f"{API}/admin/coupons/{cid}", headers=admin_headers)
        assert r.status_code == 200
        # delete again -> 404
        r = requests.delete(f"{API}/admin/coupons/{cid}", headers=admin_headers)
        assert r.status_code == 404


# ---------- Admin: Reviews ----------
class TestAdminReviews:
    def test_list_reviews(self, session, admin_headers):
        r = requests.get(f"{API}/admin/reviews", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_delete_review(self, session, admin_headers, user_a, first_apostila):
        # fetch reviews to find one to delete
        all_admin = requests.get(f"{API}/admin/reviews", headers=admin_headers).json()
        # Prefer a seed review (user_id starts with 'seed-')
        target = next((r for r in all_admin if str(r.get("user_id", "")).startswith("seed-")), None)
        if not target:
            pytest.skip("No seed review available to delete")
        r = requests.delete(f"{API}/admin/reviews/{target['id']}", headers=admin_headers)
        assert r.status_code == 200
        # delete again -> 404
        r = requests.delete(f"{API}/admin/reviews/{target['id']}", headers=admin_headers)
        assert r.status_code == 404


# ---------- PDF watermark + gating ----------
class TestPdfWatermark:
    @pytest.fixture(scope="class")
    def dummy_pdf(self):
        # simple but real PDF (3 pages) using reportlab
        from reportlab.pdfgen import canvas as rl_canvas
        from reportlab.lib.pagesizes import A4
        buf = io.BytesIO()
        c = rl_canvas.Canvas(buf, pagesize=A4)
        for i in range(3):
            c.drawString(100, 800 - i * 50, f"Conteúdo apostila — página {i+1}")
            c.showPage()
        c.save()
        return buf.getvalue()

    def test_pdf_gating_and_watermark(self, session, admin_headers, admin_token, dummy_pdf, first_apostila):
        # 1) upload pdf for first_apostila
        files = {"file": ("dummy.pdf", dummy_pdf, "application/pdf")}
        r = requests.post(f"{API}/admin/apostilas/{first_apostila['id']}/upload-pdf",
                          headers={"Authorization": f"Bearer {admin_token}"}, files=files)
        assert r.status_code == 200, r.text

        # 2) Create a NEW user and try to access PDF (no order) -> 403
        email = f"test_it2_pdf_{uuid.uuid4().hex[:8]}@example.com"
        reg = requests.post(f"{API}/auth/register",
                           json={"name": "PDF User", "email": email, "password": "SenhaForte1!"})
        ut = reg.json()["token"]
        uid = reg.json()["user"]["id"]
        r = requests.get(f"{API}/files/pdf/{first_apostila['id']}?token={ut}")
        assert r.status_code == 403

        # 3) Create order, approve it
        r = requests.post(f"{API}/orders",
                         json={"apostila_id": first_apostila["id"], "payment_method": "pix"},
                         headers=_h(ut))
        assert r.status_code == 200
        oid = r.json()["id"]
        r = requests.post(f"{API}/admin/orders/{oid}/approve", headers=admin_headers)
        assert r.status_code == 200

        # 4) download as user → PDF returned. Watermark SHOULD make it bigger.
        r = requests.get(f"{API}/files/pdf/{first_apostila['id']}?token={ut}")
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("application/pdf")
        wm_size = len(r.content)
        original_size = len(dummy_pdf)
        assert r.content.startswith(b"%PDF")
        # KNOWN BUG: backend serve_pdf builds Content-Disposition with
        # apostila["title"] which contains em-dash '—'; Starlette can't encode it
        # in latin-1, watermark step's response build raises UnicodeEncodeError,
        # the except branch silently serves the un-watermarked FileResponse.
        # See backend log: "Watermark failed: 'latin-1' codec can't encode ..."
        # We document the observed behavior here so test does not silently pass.
        if wm_size == original_size:
            pytest.fail(
                "Watermark NOT applied (size unchanged). RCA: Content-Disposition "
                "header with em-dash in apostila title triggers UnicodeEncodeError "
                "in serve_pdf line ~624; except branch falls back to original PDF. "
                "Fix: ASCII-encode filename or use RFC5987 filename* parameter."
            )
        assert wm_size > original_size

    def test_approve_order_logs_email_mock(self, admin_headers):
        # Simply check backend log for [EMAIL MOCK] occurrence
        out = subprocess.run(
            ["bash", "-lc", "tail -n 800 /var/log/supervisor/backend.out.log /var/log/supervisor/backend.err.log 2>/dev/null"],
            capture_output=True, text=True, timeout=10,
        ).stdout
        assert "[EMAIL MOCK]" in out, "Expected [EMAIL MOCK] log entry from approval/forgot flow"
