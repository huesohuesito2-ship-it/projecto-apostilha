# Admin refund requests (list / approve / deny + email) tests - iteration 21
import os, subprocess, uuid, json, time
import pytest, requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
STATE_FILE = "/tmp/admin_refund_state.json"
LOG = "/var/log/supervisor/backend.err.log"


def H(t):
    return {"Authorization": f"Bearer {t}"}


def make_user(email, name):
    r = requests.post(f"{API}/auth/register", json={"name": name, "email": email, "password": "Senha1234!"})
    assert r.status_code in (200, 201), r.text
    subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, "verify", "123456"], check=True)
    r = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def make_refund(admin_t, user_t, ap_id, reason="Motivo de teste longo"):
    o = requests.post(f"{API}/orders", headers=H(user_t), json={"apostila_id": ap_id, "payment_method": "pix"})
    assert o.status_code in (200, 201), o.text
    oid = o.json().get("id") or o.json().get("order_id")
    a = requests.post(f"{API}/admin/orders/{oid}/approve", headers=H(admin_t))
    assert a.status_code == 200, a.text
    r = requests.post(f"{API}/orders/{oid}/refund-request", headers=H(user_t), json={
        "product": "TEST_Apostila Reembolso", "model": "Apostila PDF", "purchase_date": "2026-12-18",
        "payment_method": "pix", "downloaded": True, "shared_with_third_parties": False, "reason": reason})
    assert r.status_code == 200, r.text
    return oid, r.json()["id"]


@pytest.fixture(scope="module")
def ctx():
    a = requests.post(f"{API}/auth/login", json=ADMIN)
    assert a.status_code == 200, a.text
    admin_t = a.json()["token"]
    aps = requests.get(f"{API}/apostilas").json()
    aps = aps["items"] if isinstance(aps, dict) else aps
    ap_id = aps[0]["id"]
    rnd = uuid.uuid4().hex[:6]
    t1 = make_user("test@example.com", "Maria Teste")
    t2 = make_user(f"aluno2_{rnd}@example.com", "TEST_Aluno Dois")
    t3 = make_user(f"aluno3_{rnd}@example.com", "TEST_Aluno Tres")
    o1, r1 = make_refund(admin_t, t1, ap_id)
    o2, r2 = make_refund(admin_t, t2, ap_id)
    # two extra pending ones for UI testing
    o3, r3 = make_refund(admin_t, t3, ap_id, "UI approve: " + "texto longo sem espacos " + "x" * 120)
    o4, r4 = make_refund(admin_t, t3, aps[1]["id"] if len(aps) > 1 else ap_id, "UI deny: justificativa de teste")
    st = dict(admin_t=admin_t, t1=t1, t2=t2, t3=t3, r1=r1, r2=r2, r3=r3, r4=r4,
              orders=[o1, o2, o3, o4], emails=["test@example.com", f"aluno2_{rnd}@example.com", f"aluno3_{rnd}@example.com"])
    json.dump(st, open(STATE_FILE, "w"))
    return st


class TestAdminRefunds:
    def test_list_anon(self, ctx):
        assert requests.get(f"{API}/admin/refund-requests").status_code in (401, 403)

    def test_list_non_admin_403(self, ctx):
        assert requests.get(f"{API}/admin/refund-requests", headers=H(ctx["t1"])).status_code == 403

    def test_decide_non_admin_403(self, ctx):
        for act in ("approve", "deny"):
            r = requests.post(f"{API}/admin/refund-requests/{ctx['r1']}/{act}", headers=H(ctx["t1"]))
            assert r.status_code == 403
        r = requests.post(f"{API}/admin/refund-requests/{ctx['r1']}/approve")
        assert r.status_code in (401, 403)

    def test_list_admin(self, ctx):
        r = requests.get(f"{API}/admin/refund-requests", headers=H(ctx["admin_t"]))
        assert r.status_code == 200
        items = {i["id"]: i for i in r.json()}
        for k in ("r1", "r2", "r3", "r4"):
            assert ctx[k] in items
        i = items[ctx["r1"]]
        assert "_id" not in i
        assert i["status"] == "pending"
        assert i["user_email"] == "test@example.com"
        assert i["product"] == "TEST_Apostila Reembolso"
        assert i["purchase_date"] == "2026-12-18"
        assert i["downloaded"] is True and i["shared_with_third_parties"] is False
        assert isinstance(i["amount"], (int, float))

    def test_unknown_404(self, ctx):
        for act in ("approve", "deny"):
            r = requests.post(f"{API}/admin/refund-requests/nope-{uuid.uuid4()}/{act}", headers=H(ctx["admin_t"]))
            assert r.status_code == 404

    def test_approve_and_409(self, ctx):
        ctx["log_off"] = os.path.getsize(LOG)
        r = requests.post(f"{API}/admin/refund-requests/{ctx['r1']}/approve", headers=H(ctx["admin_t"]))
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "approved"
        items = {i["id"]: i for i in requests.get(f"{API}/admin/refund-requests", headers=H(ctx["admin_t"])).json()}
        assert items[ctx["r1"]]["status"] == "approved"
        assert items[ctx["r1"]].get("decided_at")
        for act in ("approve", "deny"):
            assert requests.post(f"{API}/admin/refund-requests/{ctx['r1']}/{act}", headers=H(ctx["admin_t"])).status_code == 409
        mine = requests.get(f"{API}/refund-requests/mine", headers=H(ctx["t1"])).json()
        assert any(m["status"] == "approved" for m in mine)

    def test_deny_and_409(self, ctx):
        r = requests.post(f"{API}/admin/refund-requests/{ctx['r2']}/deny", headers=H(ctx["admin_t"]))
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "denied"
        items = {i["id"]: i for i in requests.get(f"{API}/admin/refund-requests", headers=H(ctx["admin_t"])).json()}
        assert items[ctx["r2"]]["status"] == "denied"
        assert requests.post(f"{API}/admin/refund-requests/{ctx['r2']}/approve", headers=H(ctx["admin_t"])).status_code == 409

    def test_order_not_revoked(self, ctx):
        # no access revocation intended: order of approved refund stays approved
        mine = requests.get(f"{API}/orders/mine", headers=H(ctx["t1"]))
        if mine.status_code != 200:
            pytest.skip("orders/mine not available")
        o = [x for x in mine.json() if x["id"] == ctx["orders"][0]]
        assert o and o[0]["status"] == "approved"

    def test_email_log(self, ctx):
        time.sleep(6)
        f = open(LOG, errors="ignore"); f.seek(ctx["log_off"]); log = f.read()
        print(log[-3000:])
        assert "Email (managed) sent to test@example.com" in log
