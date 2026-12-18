# Iteration 16: short_name on concursos + org_short_name on apostilas endpoints
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
SLUG = "prefeitura-de-aparecida-de-goiania-educacao"


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    tok = r.json().get("token") or r.json().get("access_token")
    if tok:
        s.headers["Authorization"] = f"Bearer {tok}"
    return s


def _concurso(slug):
    return next(c for c in requests.get(f"{BASE_URL}/api/concursos").json() if c["slug"] == slug)


def _payload(c, **kw):
    base = {k: c.get(k) or "" for k in ("name", "description", "short_name", "banca", "edital_status", "prova_date", "education_level", "salary", "vacancies")}
    base["is_published"] = c.get("is_published", True)
    base.update(kw)
    return base


# Public listing exposes short_name on every concurso
def test_concursos_expose_short_name():
    data = requests.get(f"{BASE_URL}/api/concursos").json()
    assert data and all("short_name" in c for c in data)


# Apostilas list exposes org_short_name
def test_apostilas_expose_org_short_name():
    data = requests.get(f"{BASE_URL}/api/apostilas").json()
    assert data and all("org_short_name" in a for a in data)


# Set short_name -> propagated to concursos, apostilas list, by-path, detail; then clear
def test_short_name_roundtrip(admin):
    c = _concurso(SLUG)
    assert c["short_name"] == ""
    r = admin.put(f"{BASE_URL}/api/admin/concursos/{c['id']}", json=_payload(c, short_name="  TEST  Aparecida  "))
    assert r.status_code == 200, r.text
    try:
        assert r.json()["short_name"] == "TEST Aparecida"
        assert _concurso(SLUG)["short_name"] == "TEST Aparecida"
        aps = [a for a in requests.get(f"{BASE_URL}/api/apostilas").json() if a["organization"] == c["name"]]
        assert aps and all(a["org_short_name"] == "TEST Aparecida" for a in aps)
        a = aps[0]
        d = requests.get(f"{BASE_URL}/api/apostilas/{a['id']}").json()
        assert d["org_short_name"] == "TEST Aparecida"
        bp = requests.get(f"{BASE_URL}/api/apostilas/by-path/{SLUG}/profissional-da-educacao-i-lingua-portuguesa")
        assert bp.status_code == 200, bp.text
        assert bp.json()["org_short_name"] == "TEST Aparecida"
        # other concursos unaffected
        others = [x for x in requests.get(f"{BASE_URL}/api/apostilas").json() if x["organization"] != c["name"]]
        assert all(x["org_short_name"] == "" for x in others)
    finally:
        r2 = admin.put(f"{BASE_URL}/api/admin/concursos/{c['id']}", json=_payload(c, short_name=""))
        assert r2.status_code == 200
    assert _concurso(SLUG)["short_name"] == ""
    assert all(a["org_short_name"] == "" for a in requests.get(f"{BASE_URL}/api/apostilas").json())


# Create concurso with short_name, verify, delete
def test_create_concurso_with_short_name(admin):
    r = admin.post(f"{BASE_URL}/api/admin/concursos", json={"name": "TEST_Concurso Iter16 Nome Longo", "short_name": "TEST Curto", "description": "", "is_published": False})
    assert r.status_code == 200, r.text
    d = r.json()
    try:
        assert d["short_name"] == "TEST Curto"
        lst = admin.get(f"{BASE_URL}/api/admin/concursos").json()
        hit = [x for x in lst if x["id"] == d["id"]]
        assert hit and hit[0]["short_name"] == "TEST Curto"
    finally:
        assert admin.delete(f"{BASE_URL}/api/admin/concursos/{d['id']}").status_code in (200, 204)
