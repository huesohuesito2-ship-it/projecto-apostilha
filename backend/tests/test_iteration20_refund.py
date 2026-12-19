# Refund request feature tests (iteration 20)
import os, subprocess, uuid, json
import pytest, requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
STATE_FILE = "/tmp/refund_test_state.json"


def make_user(prefix):
    email = f"{prefix}{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": "Maria Teste", "email": email, "password": "Senha1234!"})
    assert r.status_code in (200, 201), r.text
    subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, "verify", "123456"], check=True)
    r = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"})
    assert r.status_code == 200, r.text
    return email, r.json()["token"]


def H(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
def ctx():
    a = requests.post(f"{API}/auth/login", json=ADMIN)
    assert a.status_code == 200, a.text
    admin_t = a.json()["token"]
    aps = requests.get(f"{API}/apostilas").json()
    aps = aps["items"] if isinstance(aps, dict) else aps
    ap_id = aps[0]["id"]
    email1, t1 = make_user("mariaref")
    email2, t2 = make_user("joaoref")
    o1 = requests.post(f"{API}/orders", headers=H(t1), json={"apostila_id": ap_id, "payment_method": "pix"})
    print("order1", o1.status_code, o1.text[:300])
    oid1 = o1.json().get("id") or o1.json().get("order", {}).get("id") or o1.json().get("order_id")
    if not oid1:
        mine = requests.get(f"{API}/orders/mine", headers=H(t1)).json()
        oid1 = mine[0]["id"]
    o2 = requests.post(f"{API}/orders", headers=H(t1), json={"apostila_id": aps[1]["id"] if len(aps) > 1 else ap_id, "payment_method": "pix"})
    oid2 = o2.json().get("id") or o2.json().get("order_id")
    ap = requests.post(f"{API}/admin/orders/{oid1}/approve", headers=H(admin_t))
    assert ap.status_code == 200, ap.text
    st = {"email1": email1, "t1": t1, "email2": email2, "t2": t2, "approved": oid1, "pending": oid2, "ap_title": aps[0].get("title")}
    json.dump(st, open(STATE_FILE, "w"))
    return st


def body(**kw):
    b = {"product": "Apostila X", "model": "Apostila PDF", "purchase_date": "2026-12-01", "payment_method": "pix",
         "downloaded": True, "shared_with_third_parties": False, "reason": "Não atendeu minhas expectativas"}
    b.update(kw)
    return b


class TestRefund:
    def test_unauth(self, ctx):
        r = requests.post(f"{API}/orders/{ctx['approved']}/refund-request", json=body())
        assert r.status_code in (401, 403)
        assert requests.get(f"{API}/refund-requests/mine").status_code in (401, 403)

    def test_other_user_404(self, ctx):
        r = requests.post(f"{API}/orders/{ctx['approved']}/refund-request", headers=H(ctx["t2"]), json=body())
        assert r.status_code == 404

    def test_pending_400(self, ctx):
        assert ctx["pending"], "pending order not created"
        r = requests.post(f"{API}/orders/{ctx['pending']}/refund-request", headers=H(ctx["t1"]), json=body())
        assert r.status_code == 400, r.text

    @pytest.mark.parametrize("bad", [
        {"reason": "curto"}, {"payment_method": "boleto"}, {"purchase_date": "01/12/2026"},
        {"downloaded": "talvez"}, {"product": ""}, {"model": ""},
    ])
    def test_invalid_422(self, ctx, bad):
        r = requests.post(f"{API}/orders/{ctx['approved']}/refund-request", headers=H(ctx["t1"]), json=body(**bad))
        assert r.status_code == 422, r.text

    def test_missing_field_422(self, ctx):
        b = body(); b.pop("shared_with_third_parties")
        r = requests.post(f"{API}/orders/{ctx['approved']}/refund-request", headers=H(ctx["t1"]), json=b)
        assert r.status_code == 422

    def test_whitespace_reason(self, ctx):
        # reason of whitespace only padded to >=10 chars -- report if accepted
        r = requests.post(f"{API}/orders/{ctx['approved']}/refund-request", headers=H(ctx["t1"]), json=body(reason="          a"))
        print("whitespace reason status", r.status_code)
        if r.status_code == 200:
            pytest.fail("whitespace-padded reason accepted (stripped to 'a') - consumed the single refund request!")
        assert r.status_code == 422

    def test_empty_mine(self, ctx):
        r = requests.get(f"{API}/refund-requests/mine", headers=H(ctx["t2"]))
        assert r.status_code == 200 and r.json() == []


@pytest.fixture(scope="module")
def ctx_api():
    a = requests.post(f"{API}/auth/login", json=ADMIN).json()["token"]
    aps = requests.get(f"{API}/apostilas").json()
    aps = aps["items"] if isinstance(aps, dict) else aps
    email, t = make_user("anarefapi")
    o = requests.post(f"{API}/orders", headers=H(t), json={"apostila_id": aps[0]["id"], "payment_method": "pix"}).json()
    oid = o.get("id") or o.get("order_id")
    assert requests.post(f"{API}/admin/orders/{oid}/approve", headers=H(a)).status_code == 200
    return {"t": t, "oid": oid}


class TestRefundCreate:
    def test_create_and_persist(self, ctx_api):
        r = requests.post(f"{API}/orders/{ctx_api['oid']}/refund-request", headers=H(ctx_api["t"]), json=body(payment_method="card"))
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["ok"] is True and d["status"] == "pending" and isinstance(d["id"], str)
        mine = requests.get(f"{API}/refund-requests/mine", headers=H(ctx_api["t"])).json()
        assert any(m["order_id"] == ctx_api["oid"] and m["status"] == "pending" for m in mine)
        assert all("_id" not in m for m in mine)

    def test_duplicate_409(self, ctx_api):
        r = requests.post(f"{API}/orders/{ctx_api['oid']}/refund-request", headers=H(ctx_api["t"]), json=body())
        assert r.status_code == 409

    def test_order_still_approved(self, ctx_api):
        r = requests.get(f"{API}/orders/{ctx_api['oid']}", headers=H(ctx_api["t"]))
        assert r.status_code == 200 and r.json()["status"] == "approved"
