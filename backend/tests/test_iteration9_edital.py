# Iteration 9: free public edital PDF per apostila (upload/delete admin, public download), paid PDF still protected
import os
import uuid
import subprocess
import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"]).rstrip("/")
API = f"{BASE_URL}/api"
_benv = dotenv_values("/app/backend/.env")
ADMIN_EMAIL = "admin@concursoaprova.com.br"
ADMIN_PASSWORD = _benv.get("ADMIN_PASSWORD")
mdb = MongoClient(_benv["MONGO_URL"])[_benv["DB_NAME"]]

TAG = uuid.uuid4().hex[:6]
PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n" + TAG.encode()
CREATED = {"apostilas": [], "users": []}
T = 90


@pytest.fixture(scope="module")
def admin():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=T)
    if r.status_code != 200:
        pytest.skip(f"admin login failed {r.status_code}")
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    yield s
    for aid in CREATED["apostilas"]:
        s.delete(f"{API}/admin/apostilas/{aid}", timeout=T)
    for uid in CREATED["users"]:
        mdb.orders.delete_many({"user_id": uid})
        mdb.users.delete_one({"id": uid})


@pytest.fixture(scope="module")
def user():
    email = f"test_edital_{TAG}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": "TEST_Edital Aluno", "email": email, "password": "Teste@12345"}, timeout=T)
    assert r.status_code in (200, 201), r.text
    subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, "verify", "123456"], check=True)
    r = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"}, timeout=T)
    assert r.status_code == 200, r.text
    u = mdb.users.find_one({"email": email})
    CREATED["users"].append(u["id"])
    s = requests.Session()
    s.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return s


def make(admin, **kw):
    body = {"title": f"TEST_Edital {TAG}", "organization": f"TEST Org Edital {TAG}", "role_target": "Agente",
            "description": "desc", "price": 39.9}
    body.update(kw)
    r = admin.post(f"{API}/admin/apostilas", json=body, timeout=T)
    assert r.status_code == 200, r.text
    CREATED["apostilas"].append(r.json()["id"])
    return r.json()


@pytest.fixture(scope="module")
def ap(admin):
    return make(admin)


def up(sess, aid, name="edital.pdf", data=PDF, ct="application/pdf"):
    return sess.post(f"{API}/admin/apostilas/{aid}/upload-edital", files={"file": (name, data, ct)}, timeout=T)


class TestEdital:
    def test_public_no_edital_404(self, ap):
        assert requests.get(f"{API}/apostilas/{ap['id']}/edital", timeout=T).status_code == 404

    def test_upload_requires_admin(self, ap, user):
        assert up(requests, ap["id"]).status_code in (401, 403)
        assert up(user, ap["id"]).status_code in (401, 403)

    def test_upload_non_pdf_ext(self, admin, ap):
        r = up(admin, ap["id"], "x.txt", b"hello", "text/plain")
        assert r.status_code == 400

    def test_upload_fake_pdf(self, admin, ap):
        r = up(admin, ap["id"], "fake.pdf", b"not a pdf", "application/pdf")
        assert r.status_code == 400

    def test_upload_404_apostila(self, admin):
        assert up(admin, "nonexistent-id").status_code == 404

    def test_upload_ok_and_public_download(self, admin, ap):
        r = up(admin, ap["id"], f"Edital TEST {TAG}.pdf")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["edital_filename"] == f"Edital TEST {TAG}.pdf"
        assert d["edital_path"].startswith("concursoaprova/editais/")
        assert d["edital_size"] == len(PDF)
        assert "key" not in r.text.lower() or "storage_key" not in r.text.lower()
        g = requests.get(f"{API}/apostilas/{ap['id']}/edital", timeout=T)
        assert g.status_code == 200
        assert g.headers["content-type"].startswith("application/pdf")
        assert g.content == PDF
        assert "inline" in g.headers.get("content-disposition", "")
        pub = requests.get(f"{API}/apostilas/{ap['id']}", timeout=T).json()
        assert pub["edital_filename"] == f"Edital TEST {TAG}.pdf"

    def test_put_keeps_edital(self, admin, ap):
        body = {"title": f"TEST_Edital {TAG} v2", "organization": ap["organization"], "role_target": "Agente",
                "description": "desc2", "price": 41.0}
        r = admin.put(f"{API}/admin/apostilas/{ap['id']}", json=body, timeout=T)
        assert r.status_code == 200, r.text
        assert r.json().get("edital_path"), "PUT erased edital"
        assert requests.get(f"{API}/apostilas/{ap['id']}/edital", timeout=T).status_code == 200

    def test_paid_pdf_still_protected(self, ap, user):
        assert requests.get(f"{API}/files/pdf/{ap['id']}", timeout=T).status_code == 401
        assert user.get(f"{API}/files/pdf/{ap['id']}", timeout=T).status_code == 403

    def test_unpublished_hides_edital(self, admin):
        a = make(admin, title=f"TEST_EditalDraft {TAG}", is_published=False)
        assert up(admin, a["id"]).status_code == 200
        assert requests.get(f"{API}/apostilas/{a['id']}/edital", timeout=T).status_code == 404

    def test_replace_edital(self, admin, ap):
        new = PDF + b"v2"
        r = up(admin, ap["id"], "novo.pdf", new)
        assert r.status_code == 200
        g = requests.get(f"{API}/apostilas/{ap['id']}/edital", timeout=T)
        assert g.content == new

    def test_delete_requires_admin(self, ap, user):
        assert requests.delete(f"{API}/admin/apostilas/{ap['id']}/edital", timeout=T).status_code in (401, 403)
        assert user.delete(f"{API}/admin/apostilas/{ap['id']}/edital", timeout=T).status_code in (401, 403)

    def test_delete_edital(self, admin, ap):
        r = admin.delete(f"{API}/admin/apostilas/{ap['id']}/edital", timeout=T)
        assert r.status_code == 200
        assert requests.get(f"{API}/apostilas/{ap['id']}/edital", timeout=T).status_code == 404
        doc = requests.get(f"{API}/apostilas/{ap['id']}", timeout=T).json()
        assert not doc.get("edital_path")
        assert admin.delete(f"{API}/admin/apostilas/nonexistent-id/edital", timeout=T).status_code == 404
