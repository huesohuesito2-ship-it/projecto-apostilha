"""
Iteration 4 — Apostila enrichment (11 new optional fields)
Validates:
 - GET /api/apostilas (list) returns the 11 new fields
 - GET /api/apostilas/{id} returns the 11 new fields
 - POST /api/admin/apostilas creates apostila with new fields persisted
 - PUT /api/admin/apostilas/{id} updates new fields
 - PUT /api/admin/apostilas/{id} WITHOUT the new fields does not crash
   (regression — fields are Optional)
 - REGRESSION: order creation still works
 - REGRESSION: coupon validate + order with coupon_code still works
 - REGRESSION: review creation still works
 - REGRESSION: admin endpoints (coupons, email-config, mp-config,
   dashboard, orders) intact
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://email-dispatch-app--9jke99vo.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_USER = "donas"
ADMIN_PASS = "Ads102030@"

NEW_FIELDS = [
    "banca", "salary", "vacancies", "education_level", "edital_status",
    "prova_date", "workload_hours", "modules_count", "bonus_items",
    "differentials", "last_update",
]


# ──────────────────────── Fixtures ────────────────────────
@pytest.fixture(scope="session")
def s():
    return requests.Session()


@pytest.fixture(scope="session")
def admin_token(s):
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_USER, "password": ADMIN_PASS})
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    tok = r.json().get("token") or r.json().get("access_token")
    assert tok, f"no token in login resp: {r.json()}"
    return tok


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def user_token(s):
    # Create a fresh user
    suffix = uuid.uuid4().hex[:8]
    email = f"test_it4_{suffix}@example.com"
    r = s.post(f"{API}/auth/register", json={
        "name": f"TEST_IT4 {suffix}",
        "email": email,
        "password": "Pass1234!",
    })
    assert r.status_code in (200, 201), f"register failed: {r.status_code} {r.text}"
    body = r.json()
    tok = body.get("token") or body.get("access_token")
    if not tok:
        login = s.post(f"{API}/auth/login", json={"email": email, "password": "Pass1234!"})
        tok = login.json().get("token") or login.json().get("access_token")
    assert tok
    return tok


@pytest.fixture(scope="session")
def user_headers(user_token):
    return {"Authorization": f"Bearer {user_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def first_apostila():
    r = requests.get(f"{API}/apostilas")
    assert r.status_code == 200
    data = r.json()
    assert len(data) > 0, "no apostilas seeded"
    return data[0]


# ──────────────────────── Public list / detail ────────────────────────
class TestPublicApostilas:
    def test_list_returns_new_fields(self, first_apostila):
        for f in NEW_FIELDS:
            assert f in first_apostila, f"missing field {f} in list response"

    def test_list_field_types(self):
        r = requests.get(f"{API}/apostilas")
        assert r.status_code == 200
        data = r.json()
        a = data[0]
        assert isinstance(a["banca"], str)
        assert isinstance(a["salary"], (int, float))
        assert isinstance(a["vacancies"], int)
        assert isinstance(a["education_level"], str)
        assert isinstance(a["edital_status"], str)
        assert isinstance(a["prova_date"], str)
        assert isinstance(a["workload_hours"], int)
        assert isinstance(a["modules_count"], int)
        assert isinstance(a["bonus_items"], list)
        assert isinstance(a["differentials"], list)
        assert isinstance(a["last_update"], str)

    def test_detail_returns_new_fields(self, first_apostila):
        r = requests.get(f"{API}/apostilas/{first_apostila['id']}")
        assert r.status_code == 200
        body = r.json()
        for f in NEW_FIELDS:
            assert f in body, f"missing field {f} in detail response"
        # Sanity values from seed (enrich_apostilas.py)
        assert body["last_update"] == "Janeiro/2026"
        assert len(body["bonus_items"]) >= 1
        assert len(body["differentials"]) >= 1

    def test_all_44_apostilas_enriched(self):
        """All 44 seeded apostilas must have last_update populated."""
        r = requests.get(f"{API}/apostilas")
        data = r.json()
        missing = [a["id"] for a in data if not a.get("last_update")]
        assert not missing, f"{len(missing)} apostilas missing last_update enrichment"

    def test_detail_unknown_id_404(self):
        r = requests.get(f"{API}/apostilas/does-not-exist-xxx")
        assert r.status_code == 404


# ──────────────────────── Admin CRUD with new fields ────────────────────────
class TestAdminApostilaCRUD:
    created_id = None

    def test_create_with_new_fields(self, admin_headers):
        payload = {
            "title": "TEST_IT4 Concurso XYZ",
            "subtitle": "Apostila de teste iter4",
            "organization": "TEST_IT4_ORG",
            "role_target": "Analista",
            "description": "Apostila criada por test_iteration4.py",
            "summary": ["Módulo 1", "Módulo 2"],
            "pages": 100,
            "price": 49.90,
            "is_published": True,
            "is_featured": False,
            "banca": "CEBRASPE",
            "salary": 8500.55,
            "vacancies": 350,
            "education_level": "Superior",
            "edital_status": "Edital publicado",
            "prova_date": "Setembro/2026",
            "workload_hours": 480,
            "modules_count": 12,
            "bonus_items": ["Bônus A", "Bônus B"],
            "differentials": ["Dif 1", "Dif 2"],
            "last_update": "Janeiro/2026",
        }
        r = requests.post(f"{API}/admin/apostilas", json=payload, headers=admin_headers)
        assert r.status_code in (200, 201), f"{r.status_code} {r.text}"
        body = r.json()
        assert "id" in body
        TestAdminApostilaCRUD.created_id = body["id"]

        # All new fields persisted
        for f in NEW_FIELDS:
            assert body.get(f) == payload[f], f"field {f} mismatch: {body.get(f)} != {payload[f]}"

        # GET to verify persistence
        r2 = requests.get(f"{API}/apostilas/{body['id']}")
        assert r2.status_code == 200
        b2 = r2.json()
        for f in NEW_FIELDS:
            assert b2.get(f) == payload[f]

    def test_update_new_fields(self, admin_headers):
        aid = TestAdminApostilaCRUD.created_id
        assert aid, "needs prior create"
        payload = {
            "title": "TEST_IT4 Concurso XYZ (updated)",
            "subtitle": "edited",
            "organization": "TEST_IT4_ORG",
            "role_target": "Analista",
            "description": "edited desc",
            "summary": ["m1", "m2", "m3"],
            "pages": 120,
            "price": 59.90,
            "is_published": True,
            "is_featured": True,
            "banca": "FGV",
            "salary": 9999.99,
            "vacancies": 500,
            "education_level": "Médio/Superior",
            "edital_status": "Inscrições abertas",
            "prova_date": "Outubro/2026",
            "workload_hours": 520,
            "modules_count": 14,
            "bonus_items": ["X", "Y", "Z"],
            "differentials": ["alpha"],
            "last_update": "Fevereiro/2026",
        }
        r = requests.put(f"{API}/admin/apostilas/{aid}", json=payload, headers=admin_headers)
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        body = r.json()
        assert body["banca"] == "FGV"
        assert body["salary"] == 9999.99
        assert body["last_update"] == "Fevereiro/2026"

        # GET verify
        r2 = requests.get(f"{API}/apostilas/{aid}")
        b2 = r2.json()
        assert b2["banca"] == "FGV"
        assert b2["differentials"] == ["alpha"]
        assert b2["bonus_items"] == ["X", "Y", "Z"]

    def test_update_without_new_fields_regression(self, admin_headers):
        """PUT WITHOUT the new fields: must not 500. Optional fields default to empty."""
        aid = TestAdminApostilaCRUD.created_id
        assert aid
        minimal_payload = {
            "title": "TEST_IT4 Concurso XYZ (minimal)",
            "subtitle": "",
            "organization": "TEST_IT4_ORG",
            "role_target": "Analista",
            "description": "desc",
            "summary": [],
            "pages": 0,
            "price": 19.90,
            "is_published": True,
            "is_featured": False,
        }
        r = requests.put(f"{API}/admin/apostilas/{aid}", json=minimal_payload, headers=admin_headers)
        assert r.status_code == 200, f"PUT minimal failed: {r.status_code} {r.text}"
        body = r.json()
        # Defaults applied
        assert body.get("banca") == ""
        assert body.get("salary") in (0, 0.0)
        assert body.get("bonus_items") == []
        assert body.get("differentials") == []
        assert body.get("last_update") == ""

    def test_zz_cleanup_delete(self, admin_headers):
        aid = TestAdminApostilaCRUD.created_id
        if not aid:
            pytest.skip("nothing to delete")
        r = requests.delete(f"{API}/admin/apostilas/{aid}", headers=admin_headers)
        assert r.status_code in (200, 204)
        # Confirm gone
        r2 = requests.get(f"{API}/apostilas/{aid}")
        assert r2.status_code == 404


# ──────────────────────── Regression: orders, coupons, reviews ────────────────────────
class TestRegressionOrdersCouponsReviews:
    order_id = None

    def test_create_order_no_coupon(self, user_headers, first_apostila):
        payload = {"apostila_id": first_apostila["id"], "payment_method": "pix"}
        r = requests.post(f"{API}/orders", json=payload, headers=user_headers)
        # Order creation can return 200 with mp_error if MP not configured — that's expected mock state
        assert r.status_code in (200, 201), f"{r.status_code} {r.text}"
        body = r.json()
        assert "id" in body or "order_id" in body or "mp_error" in body
        TestRegressionOrdersCouponsReviews.order_id = body.get("id") or body.get("order_id")

    def test_validate_coupon(self, first_apostila):
        # PRIMEIRO10 is the seeded code (per iteration_3 context)
        r = requests.post(f"{API}/coupons/validate", json={
            "code": "PRIMEIRO10", "apostila_id": first_apostila["id"]
        })
        # Either valid or expired/over-used → return 200 with valid:false, OR 200 with discount
        assert r.status_code in (200, 400, 404), f"{r.status_code} {r.text}"

    def test_create_order_with_coupon(self, user_headers, first_apostila):
        payload = {
            "apostila_id": first_apostila["id"],
            "payment_method": "pix",
            "coupon_code": "PRIMEIRO10",
        }
        r = requests.post(f"{API}/orders", json=payload, headers=user_headers)
        # Acceptable: 200/201 with discount applied, or 400 if coupon expired
        assert r.status_code in (200, 201, 400), f"{r.status_code} {r.text}"

    def test_create_review(self, user_headers, first_apostila):
        payload = {"rating": 5, "comment": "TEST_IT4 review — não excluir manualmente."}
        r = requests.post(f"{API}/apostilas/{first_apostila['id']}/reviews",
                          json=payload, headers=user_headers)
        # 200/201 success, 400 if user already reviewed (idempotent run), 403 if not approved-buyer
        assert r.status_code in (200, 201, 400, 403), f"{r.status_code} {r.text}"


# ──────────────────────── Regression: admin endpoints intact ────────────────────────
class TestRegressionAdminEndpoints:
    def test_dashboard(self, admin_headers):
        r = requests.get(f"{API}/admin/dashboard", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        # Just check it returns a dict (shape may vary)
        assert isinstance(body, dict)

    def test_admin_apostilas_list(self, admin_headers):
        r = requests.get(f"{API}/admin/apostilas", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        # Check the new fields present in admin list too
        if data:
            for f in NEW_FIELDS:
                assert f in data[0], f"admin list missing {f}"

    def test_admin_orders(self, admin_headers):
        r = requests.get(f"{API}/admin/orders", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_coupons(self, admin_headers):
        r = requests.get(f"{API}/admin/coupons", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_email_config(self, admin_headers):
        r = requests.get(f"{API}/admin/email-config", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        for k in ("configured", "source", "api_key_masked", "has_api_key"):
            assert k in body, f"email-config missing {k}"

    def test_admin_mp_config(self, admin_headers):
        r = requests.get(f"{API}/admin/mp-config", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), dict)
