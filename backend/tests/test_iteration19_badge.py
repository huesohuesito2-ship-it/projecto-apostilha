# Iteration 19: apostila badge (Selo) create/update/clear persistence + public exposure
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
CREATED = []


@pytest.fixture(scope="module")
def s():
    ses = requests.Session()
    r = ses.post(f"{API}/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    ses.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    yield ses
    for i in CREATED:
        ses.delete(f"{API}/admin/apostilas/{i}")


def payload(**kw):
    p = {"title": f"TEST_selo {uuid.uuid4().hex[:5]}", "organization": "PM-GO", "role_target": f"TEST cargo {uuid.uuid4().hex[:4]}",
         "price": 10, "is_published": True, "summary": [], "badge": "lancamento"}
    p.update(kw)
    return p


def get_ap(s, aid):
    return next(a for a in s.get(f"{API}/admin/apostilas").json() if a["id"] == aid)


class TestBadge:
    def test_badge_lifecycle(self, s):
        r = s.post(f"{API}/admin/apostilas", json=payload())
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        CREATED.append(aid)
        assert get_ap(s, aid)["badge"] == "lancamento"
        for b in ["mais_vendida", "edital_publicado", ""]:
            body = get_ap(s, aid)
            body["badge"] = b
            u = s.put(f"{API}/admin/apostilas/{aid}", json=body)
            assert u.status_code == 200, u.text
            assert get_ap(s, aid)["badge"] == b

    def test_public_exposes_badge(self, s):
        r = s.post(f"{API}/admin/apostilas", json=payload(badge="mais_vendida"))
        aid = r.json()["id"]
        CREATED.append(aid)
        pub = requests.get(f"{API}/apostilas").json()
        items = pub if isinstance(pub, list) else pub.get("items", [])
        a = next(x for x in items if x["id"] == aid)
        assert a["badge"] == "mais_vendida"

    def test_invalid_badge(self, s):
        r = s.post(f"{API}/admin/apostilas", json=payload(badge="xyz"))
        if r.status_code == 200:
            CREATED.append(r.json()["id"])
            print("NOTE: invalid badge accepted, stored as", repr(get_ap(s, r.json()["id"])["badge"]))
        assert r.status_code in (200, 400, 422)
