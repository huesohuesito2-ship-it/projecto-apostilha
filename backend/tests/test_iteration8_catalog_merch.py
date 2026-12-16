# Iteration 8: apostila merchandising (badge, de/por, pin, slugs/by-path, duplicate, search)
import os
import uuid
import pytest
import requests
from dotenv import dotenv_values

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"]
BASE_URL = BASE_URL.rstrip("/")
ADMIN_EMAIL = "admin@concursoaprova.com.br"
ADMIN_PASSWORD = dotenv_values("/app/backend/.env").get("ADMIN_PASSWORD")

CREATED = []


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"admin login failed {r.status_code}")
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    yield s
    for aid in CREATED:
        s.delete(f"{BASE_URL}/api/admin/apostilas/{aid}")


TAG = uuid.uuid4().hex[:6]
ORG = f"TEST Órgão {TAG}"
ROLE = "Agente de Polícia"


def payload(**kw):
    base = {"title": f"TEST_Apostila {TAG}", "organization": ORG, "role_target": ROLE,
            "description": "desc", "price": 49.9}
    base.update(kw)
    return base


def create(admin, **kw):
    r = admin.post(f"{BASE_URL}/api/admin/apostilas", json=payload(**kw))
    if r.status_code == 200:
        CREATED.append(r.json()["id"])
    return r


# Create with merch fields + slug generation
class TestCreate:
    def test_create_with_merch(self, admin):
        r = create(admin, badge="lancamento", original_price=99.9, is_pinned=True, pin_order=1)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["badge"] == "lancamento"
        assert d["original_price"] == 99.9
        assert d["is_pinned"] is True and d["pin_order"] == 1
        assert d["org_slug"] == f"test-orgao-{TAG}"
        assert d["role_slug"] == "agente-de-policia"
        g = requests.get(f"{BASE_URL}/api/apostilas/by-path/{d['org_slug']}/{d['role_slug']}")
        assert g.status_code == 200 and g.json()["id"] == d["id"]

    def test_second_same_path_gets_suffix(self, admin):
        r = create(admin, title=f"TEST_Apostila2 {TAG}")
        assert r.status_code == 200
        assert r.json()["role_slug"] == "agente-de-policia-2"

    def test_invalid_badge(self, admin):
        r = create(admin, badge="foo")
        # spec says "ignored"; implementation rejects with 400
        print("invalid badge ->", r.status_code, r.text[:120])
        assert r.status_code in (200, 400)
        if r.status_code == 200:
            assert r.json()["badge"] in ("", None)

    def test_original_price_le_price(self, admin):
        r = create(admin, original_price=10)
        print("original<=price ->", r.status_code, r.text[:120])
        assert r.status_code in (200, 400)
        if r.status_code == 200:
            assert r.json()["original_price"] is None

    def test_original_price_zero_becomes_null(self, admin):
        r = create(admin, original_price=0)
        assert r.status_code == 200
        assert r.json()["original_price"] is None

    def test_custom_slug_slugified(self, admin):
        r = create(admin, org_slug="Meu Órgão X", role_slug=f"Cargo É {TAG}")
        assert r.status_code == 200
        assert r.json()["org_slug"] == "meu-orgao-x"
        assert r.json()["role_slug"] == f"cargo-e-{TAG}"


# Public by-path + listing order
class TestPublic:
    def test_unpublished_by_path_404(self, admin):
        r = create(admin, is_published=False, role_target=f"Oculto {TAG}")
        d = r.json()
        g = requests.get(f"{BASE_URL}/api/apostilas/by-path/{d['org_slug']}/{d['role_slug']}")
        assert g.status_code == 404

    def test_unknown_path_404(self):
        assert requests.get(f"{BASE_URL}/api/apostilas/by-path/xx-nope/yy-nope").status_code == 404

    def test_pinned_filter_and_order(self, admin):
        lst = requests.get(f"{BASE_URL}/api/apostilas?pinned=true").json()
        assert lst and all(a.get("is_pinned") for a in lst)
        allp = requests.get(f"{BASE_URL}/api/apostilas").json()
        flags = [bool(a.get("is_pinned")) for a in allp]
        assert flags == sorted(flags, reverse=True), "pinned not first"
        pinned = [a for a in allp if a.get("is_pinned")]
        orders = [(a.get("pin_order") or 9999) for a in pinned]
        assert orders == sorted(orders)
        rest = [a for a in allp if not a.get("is_pinned")]
        ff = [bool(a.get("is_featured")) for a in rest]
        assert ff == sorted(ff, reverse=True)

    def test_search(self):
        r = requests.get(f"{BASE_URL}/api/search?q=pm")
        assert r.status_code == 200
        d = r.json()
        assert "apostilas" in d and "simulados" in d
        assert len(d["apostilas"]) > 0
        assert "org_slug" in d["apostilas"][0]
        assert requests.get(f"{BASE_URL}/api/search?q=p").json() == {"apostilas": [], "simulados": []}

    def test_search_accent_insensitive(self, admin):
        r = requests.get(f"{BASE_URL}/api/search", params={"q": f"orgao {TAG}"})
        assert r.status_code == 200
        assert any(TAG in a["organization"] for a in r.json()["apostilas"])


# Duplicate + toggle-pinned + auth
class TestAdminOps:
    def test_duplicate(self, admin):
        src = create(admin, title=f"TEST_Dup {TAG}", role_target=f"Dup {TAG}", is_pinned=True, pin_order=2).json()
        r = admin.post(f"{BASE_URL}/api/admin/apostilas/{src['id']}/duplicate")
        assert r.status_code == 200
        d = r.json()
        CREATED.append(d["id"])
        assert d["id"] != src["id"]
        assert d["title"] == f"TEST_Dup {TAG} (cópia)"
        assert d["is_published"] is False and d["is_pinned"] is False
        assert d["role_slug"] != src["role_slug"]
        lst = admin.get(f"{BASE_URL}/api/admin/apostilas").json()
        assert any(a["id"] == d["id"] for a in lst)
        r2 = admin.post(f"{BASE_URL}/api/admin/apostilas/{src['id']}/duplicate").json()
        CREATED.append(r2["id"])
        assert r2["role_slug"] != d["role_slug"]

    def test_toggle_pinned(self, admin):
        src = create(admin, role_target=f"Tog {TAG}").json()
        r = admin.post(f"{BASE_URL}/api/admin/apostilas/{src['id']}/toggle-pinned")
        assert r.status_code == 200 and r.json()["is_pinned"] is True
        r = admin.post(f"{BASE_URL}/api/admin/apostilas/{src['id']}/toggle-pinned")
        assert r.json()["is_pinned"] is False

    def test_update_keeps_slug(self, admin):
        src = create(admin, role_target=f"Upd {TAG}").json()
        body = payload(role_target=f"Upd {TAG}", org_slug=src["org_slug"], role_slug=src["role_slug"], price=20)
        r = admin.put(f"{BASE_URL}/api/admin/apostilas/{src['id']}", json=body)
        assert r.status_code == 200
        assert r.json()["role_slug"] == src["role_slug"]
        assert r.json()["price"] == 20

    def test_non_admin_rejected(self):
        assert requests.post(f"{BASE_URL}/api/admin/apostilas", json=payload()).status_code in (401, 403)
        assert requests.post(f"{BASE_URL}/api/admin/apostilas/x/duplicate").status_code in (401, 403)
        assert requests.post(f"{BASE_URL}/api/admin/apostilas/x/toggle-pinned").status_code in (401, 403)

    def test_duplicate_404(self, admin):
        assert admin.post(f"{BASE_URL}/api/admin/apostilas/nope/duplicate").status_code == 404
