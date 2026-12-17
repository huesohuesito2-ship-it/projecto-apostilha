# Iteration 14: Concursos (banner per concurso + multiple apostilas per concurso) API tests
import io
import os

import pytest
import requests
from PIL import Image, ImageDraw

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
NAME = "TEST_Concurso API Banner"


def png_bytes():
    img = Image.new("RGB", (1600, 1000))
    d = ImageDraw.Draw(img)
    for y in range(1000):
        d.line([(0, y), (1600, y)], fill=(20, 40 + y // 8, 120))
    d.text((80, 80), "TEST BANNER", fill=(255, 255, 255))
    b = io.BytesIO()
    img.save(b, "PNG")
    return b.getvalue()


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return s


@pytest.fixture(scope="module")
def created(admin):
    state = {"concursos": [], "apostilas": []}
    yield state
    for a in state["apostilas"]:
        admin.delete(f"{BASE_URL}/api/admin/apostilas/{a}")
    for c in state["concursos"]:
        admin.delete(f"{BASE_URL}/api/admin/concursos/{c}")


def apostila_payload(role, price, published=True):
    return {"title": f"TEST_Apostila {role}", "organization": NAME, "role_target": role,
            "description": "TEST desc", "price": price, "is_published": published}


# Auth guard
class TestAuthGuard:
    @pytest.mark.parametrize("method,path", [
        ("get", "/api/admin/concursos"), ("post", "/api/admin/concursos"),
        ("put", "/api/admin/concursos/x"), ("delete", "/api/admin/concursos/x"),
        ("delete", "/api/admin/concursos/x/banner"), ("post", "/api/admin/concursos/x/upload-banner"),
    ])
    def test_unauth(self, method, path):
        r = getattr(requests, method)(f"{BASE_URL}{path}", json={"name": "x"})
        assert r.status_code in (401, 403), r.status_code


# Full flow: create concurso, banner, 3 apostilas, public visibility
class TestConcursoFlow:
    def test_flow(self, admin, created):
        r = admin.post(f"{BASE_URL}/api/admin/concursos", json={"name": NAME, "banca": "CEBRASPE", "description": "TEST d"})
        assert r.status_code == 200, r.text
        c = r.json()
        created["concursos"].append(c["id"])
        assert c["slug"] == "test-concurso-api-banner" and c["is_virtual"] is False and c["apostila_count"] == 0

        # duplicate
        assert admin.post(f"{BASE_URL}/api/admin/concursos", json={"name": NAME}).status_code == 400
        # short name
        assert admin.post(f"{BASE_URL}/api/admin/concursos", json={"name": " a "}).status_code == 400

        # 0 apostilas -> hidden publicly
        assert c["slug"] not in [x["slug"] for x in requests.get(f"{BASE_URL}/api/concursos").json()]
        assert requests.get(f"{BASE_URL}/api/concursos/{c['slug']}").status_code == 404

        # banner txt -> 400, png -> 200 + served
        r = admin.post(f"{BASE_URL}/api/admin/concursos/{c['id']}/upload-banner", files={"file": ("a.txt", b"hi", "text/plain")})
        assert r.status_code == 400
        r = admin.post(f"{BASE_URL}/api/admin/concursos/{c['id']}/upload-banner", files={"file": ("b.png", png_bytes(), "image/png")})
        assert r.status_code == 200, r.text
        url = r.json()["banner_url"]
        img = requests.get(f"{BASE_URL}{url}")
        assert img.status_code == 200 and img.headers["content-type"].startswith("image/")

        # 3 apostilas + 1 unpublished
        for role, price in [("Escrivão", 59.90), ("Delegado", 79.90), ("Agente de Polícia", 49.90)]:
            r = admin.post(f"{BASE_URL}/api/admin/apostilas", json=apostila_payload(role, price))
            assert r.status_code == 200, r.text
            created["apostilas"].append(r.json()["id"])
        r = admin.post(f"{BASE_URL}/api/admin/apostilas", json=apostila_payload("Perito", 9.90, published=False))
        created["apostilas"].append(r.json()["id"])

        pub = requests.get(f"{BASE_URL}/api/concursos/{c['slug']}")
        assert pub.status_code == 200
        p = pub.json()
        assert p["apostila_count"] == 3 and abs(p["min_price"] - 49.90) < 0.001 and p["banner_url"] == url
        assert p["banca"] == "CEBRASPE"
        items = requests.get(f"{BASE_URL}/api/apostilas", params={"organization": NAME}).json()
        assert len(items) == 3
        assert all(i["org_slug"] == c["slug"] for i in items), [i["org_slug"] for i in items]
        # each detail by path
        for i in items:
            d = requests.get(f"{BASE_URL}/api/apostilas/by-path/{i['org_slug']}/{i['role_slug']}")
            assert d.status_code == 200 and d.json()["id"] == i["id"]

        # admin list counts unpublished too
        adm = [x for x in admin.get(f"{BASE_URL}/api/admin/concursos").json() if x["id"] == c["id"]][0]
        assert adm["apostila_count"] == 4

        # unpublish concurso -> hidden
        r = admin.put(f"{BASE_URL}/api/admin/concursos/{c['id']}", json={"name": NAME, "banca": "CEBRASPE", "description": "TEST d", "is_published": False})
        assert r.status_code == 200
        assert requests.get(f"{BASE_URL}/api/concursos/{c['slug']}").status_code == 404
        r = admin.put(f"{BASE_URL}/api/admin/concursos/{c['id']}", json={"name": NAME, "banca": "CEBRASPE", "description": "TEST d2", "is_published": True})
        assert r.json()["description"] == "TEST d2"

        # remove banner
        assert admin.delete(f"{BASE_URL}/api/admin/concursos/{c['id']}/banner").status_code == 200
        assert requests.get(f"{BASE_URL}/api/concursos/{c['slug']}").json()["banner_url"] is None


# Public list sanity + legacy 2-segment route
class TestPublic:
    def test_public_list_and_legacy(self):
        lst = requests.get(f"{BASE_URL}/api/concursos").json()
        assert all(x["apostila_count"] > 0 and x["is_published"] for x in lst)
        assert "pm-go" in [x["slug"] for x in lst]
        assert requests.get(f"{BASE_URL}/api/concursos/does-not-exist").status_code == 404
        assert requests.get(f"{BASE_URL}/api/apostilas/by-path/pm-go/soldado").status_code == 200

    def test_delete_404(self, admin):
        assert admin.delete(f"{BASE_URL}/api/admin/concursos/nope").status_code == 404
        assert admin.put(f"{BASE_URL}/api/admin/concursos/nope", json={"name": "x y"}).status_code == 404
