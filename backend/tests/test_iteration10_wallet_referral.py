# Iteration 10: referral + wallet system (register with ref, commission, balance purchase, refund, topups)
import os
import subprocess
import uuid

import pytest
import requests

BASE_URL = (os.environ.get("TEST_API_BASE") or "http://localhost:8001").rstrip("/")
API = f"{BASE_URL}/api"
HELPER = "/app/scripts/test_wallet_helper.py"
CREATED = []


def _sh(*args):
    r = subprocess.run(["python3", *args], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr


def register_user(first="TEST", ref=None):
    email = f"test_{uuid.uuid4().hex[:10]}@example.com"
    body = {"name": f"{first} Silva Souza", "email": email, "password": "Senha@1234"}
    if ref is not None:
        body["ref"] = ref
    r = requests.post(f"{API}/auth/register", json=body)
    assert r.status_code == 200, r.text
    _sh("/app/scripts/set_auth_code.py", email, "verify", "123456")
    v = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"})
    assert v.status_code == 200, v.text
    data = v.json()
    CREATED.append(data["user"]["id"])
    return {"email": email, "token": data["token"], "id": data["user"]["id"]}


def H(u):
    return {"Authorization": f"Bearer {u['token']}"}


def wallet(u):
    r = requests.get(f"{API}/wallet", headers=H(u))
    assert r.status_code == 200, r.text
    return r.json()


def credit(u, amount):
    _sh(HELPER, "credit", u["id"], str(amount))


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    if CREATED:
        _sh(HELPER, "cleanup", *CREATED)


@pytest.fixture(scope="module")
def admin():
    r = requests.post(f"{API}/auth/login", json={"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"})
    if r.status_code != 200:
        pytest.skip("admin login failed")
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def apostilas():
    r = requests.get(f"{API}/apostilas")
    d = r.json()
    items = d.get("items", d) if isinstance(d, dict) else d
    items = [a for a in items if float(a["price"]) > 0]
    assert len(items) >= 3
    return items


@pytest.fixture(scope="module")
def referrer():
    return register_user("Referente")


# Referral link + registration
class TestReferral:
    def test_referral_lookup(self, referrer):
        code = wallet(referrer)["referral_code"]
        r = requests.get(f"{API}/referrals/{code}")
        assert r.status_code == 200
        assert r.json() == {"valid": True, "referrer_first_name": "Referente"}
        assert requests.get(f"{API}/referrals/{code.lower()}").status_code == 200
        assert requests.get(f"{API}/referrals/ZZZZZZZZ").status_code == 404

    def test_register_with_ref_links(self, referrer):
        code = wallet(referrer)["referral_code"]
        u = register_user("Indicado", ref=code)
        w = wallet(referrer)
        assert w["referred_count"] == 1
        refs = requests.get(f"{API}/wallet/referrals", headers=H(referrer)).json()
        assert len(refs) == 1 and refs[0]["name"] == "Indicado S."
        assert refs[0]["earned"] == 0
        assert wallet(u)["referral_code"] != code

    def test_invalid_ref_ignored(self):
        u = register_user("Invalido", ref="NOPE!!123")
        assert wallet(u)["balance"] == 0

    def test_wallet_auth_required(self):
        for path in ["/wallet", "/wallet/summary", "/wallet/referrals"]:
            assert requests.get(f"{API}{path}").status_code == 401
        assert requests.post(f"{API}/wallet/topups", json={"amount": 20, "payment_method": "pix"}).status_code == 401


# Commission on approved orders
class TestCommission:
    def test_commission_once(self, admin, apostilas):
        ref = register_user("Padrinho")
        code = wallet(ref)["referral_code"]
        buyer = register_user("Comprador", ref=code)
        a = apostilas[0]
        r = requests.post(f"{API}/orders", headers=H(buyer), json={"apostila_id": a["id"], "payment_method": "pix"})
        assert r.status_code == 200, r.text
        o = r.json()
        assert o["status"] == "pending" and o.get("mp_error")
        for _ in range(2):
            assert requests.post(f"{API}/admin/orders/{o['id']}/approve", headers=admin).status_code == 200
        w = wallet(ref)
        expected = round(float(a["price"]) * 0.2 + 1e-9, 2)
        assert w["balance"] == expected
        assert w["total_earned"] == expected and w["buyers_count"] == 1
        comm = [t for t in w["transactions"] if t["kind"] == "referral_commission"]
        assert len(comm) == 1
        refs = requests.get(f"{API}/wallet/referrals", headers=H(ref)).json()
        assert refs[0]["purchases"] == 1 and refs[0]["earned"] == expected
        # buying same apostila again -> blocked
        r2 = requests.post(f"{API}/orders", headers=H(buyer), json={"apostila_id": a["id"], "payment_method": "pix"})
        assert r2.status_code == 400

    def test_non_referred_pays_nothing(self, admin, apostilas):
        u = register_user("Solo")
        o = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": apostilas[1]["id"], "payment_method": "card"}).json()
        assert requests.post(f"{API}/admin/orders/{o['id']}/approve", headers=admin).status_code == 200
        orders = requests.get(f"{API}/orders", headers=H(u)).json()
        assert orders[0]["status"] == "approved"
        assert wallet(u)["balance"] == 0

    def test_balance_only_purchase_gives_zero_commission(self, apostilas):
        ref = register_user("Padrinho")
        code = wallet(ref)["referral_code"]
        buyer = register_user("Saldista", ref=code)
        credit(buyer, 100)
        o = requests.post(f"{API}/orders", headers=H(buyer), json={"apostila_id": apostilas[2]["id"], "payment_method": "pix", "use_balance": True}).json()
        assert o["status"] == "approved"
        assert wallet(ref)["balance"] == 0


# Balance at checkout
class TestBalancePurchase:
    def test_full_cover(self, apostilas):
        u = register_user("Cheio")
        credit(u, 60)
        a = apostilas[0]
        r = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": a["id"], "payment_method": "pix", "use_balance": True})
        assert r.status_code == 200
        o = r.json()
        assert o["status"] == "approved" and o["payment_method"] == "balance"
        assert o["balance_used"] == float(a["price"]) and o["cash_amount"] == 0
        assert wallet(u)["balance"] == round(60 - float(a["price"]) + 1e-9, 2)
        g = requests.get(f"{API}/orders/{o['id']}", headers=H(u)).json()
        assert g["status"] == "approved"
        dup = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": a["id"], "payment_method": "pix", "use_balance": True})
        assert dup.status_code == 400
        assert wallet(u)["balance"] == round(60 - float(a["price"]) + 1e-9, 2)

    def test_partial_cover_mp_error_refunds(self, apostilas):
        u = register_user("Parcial")
        credit(u, 20)
        o = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": apostilas[1]["id"], "payment_method": "pix", "use_balance": True}).json()
        assert o["status"] == "rejected" and o.get("mp_error") and o.get("balance_refunded")
        assert o["balance_used"] == 20
        w = wallet(u)
        assert w["balance"] == 20
        kinds = sorted(t["kind"] for t in w["transactions"])
        assert kinds == ["purchase", "refund", "topup"]

    def test_leftover_balance_usable_after_float_drift(self, apostilas):
        # 75 - 49.99 = 25.009999999999998 in float; balance shown 25.01 must still be usable
        u = register_user("Drift")
        credit(u, 75)
        o1 = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": apostilas[0]["id"], "payment_method": "pix", "use_balance": True}).json()
        assert o1["status"] == "approved"
        assert wallet(u)["balance"] == 25.01
        o2 = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": apostilas[1]["id"], "payment_method": "pix", "use_balance": True}).json()
        assert o2["balance_used"] == 25.01, f"leftover balance not used: balance_used={o2['balance_used']}"

    def test_use_balance_false_does_not_debit(self, apostilas):
        u = register_user("Semsaldo")
        credit(u, 100)
        o = requests.post(f"{API}/orders", headers=H(u), json={"apostila_id": apostilas[1]["id"], "payment_method": "pix", "use_balance": False}).json()
        assert o["balance_used"] == 0 and o["status"] == "pending"
        assert wallet(u)["balance"] == 100


# Admin reject refunds reserved balance once
class TestAdminReject:
    def test_reject_refunds_once(self, admin, apostilas):
        u = register_user("Rejeitado")
        credit(u, 30)
        # Simulate a pending order holding reserved balance: create order with no balance, then set balance_used via debit path
        # (MP unconfigured -> partial-balance orders auto-reject), so emulate via helper-less flow using DB through admin approve/reject.
        import sys
        sys.path.insert(0, "/app/backend")
        code = f"""
import sys, asyncio
sys.path.insert(0, '/app/backend')
from dotenv import load_dotenv
load_dotenv('/app/backend/.env')
import server, wallet, uuid
async def m():
    oid = str(uuid.uuid4())
    ok = await wallet.debit(server.db, server.now_iso, '{u['id']}', 30, 'purchase', 'teste', order_id=oid)
    assert ok
    await server.db.orders.insert_one({{'id': oid, 'user_id': '{u['id']}', 'user_email': '{u['email']}', 'user_name': 'Rejeitado Silva Souza',
        'item_type': 'apostila', 'apostila_id': '{apostilas[0]['id']}', 'simulado_id': None, 'apostila_title': 'TEST', 'amount': 49.99,
        'balance_used': 30.0, 'cash_amount': 19.99, 'payment_method': 'pix', 'status': 'pending', 'created_at': server.now_iso(), 'updated_at': server.now_iso()}})
    print(oid)
asyncio.run(m())
"""
        r = subprocess.run(["python3", "-c", code], capture_output=True, text=True, timeout=60)
        assert r.returncode == 0, r.stderr
        oid = r.stdout.strip().splitlines()[-1]
        assert wallet(u)["balance"] == 0
        for _ in range(2):
            assert requests.post(f"{API}/admin/orders/{oid}/reject", headers=admin).status_code == 200
        assert wallet(u)["balance"] == 30
        # approving after refund re-debits the balance
        assert requests.post(f"{API}/admin/orders/{oid}/approve", headers=admin).status_code == 200
        assert wallet(u)["balance"] == 0


# Topups
class TestTopups:
    def test_topup_validation(self):
        u = register_user("Recarga")
        for amt in [9.99, 2000.01, 0, -5]:
            r = requests.post(f"{API}/wallet/topups", headers=H(u), json={"amount": amt, "payment_method": "pix"})
            assert r.status_code == 400, (amt, r.text)
        assert requests.post(f"{API}/wallet/topups", headers=H(u), json={"amount": 50, "payment_method": "boleto"}).status_code == 422
        r = requests.post(f"{API}/wallet/topups", headers=H(u), json={"amount": 50, "payment_method": "pix"})
        assert r.status_code == 200
        t = r.json()
        assert t["amount"] == 50 and t["status"] == "pending" and t.get("mp_error") and "_id" not in t
        g = requests.get(f"{API}/wallet/topups/{t['id']}", headers=H(u))
        assert g.status_code == 200 and g.json()["id"] == t["id"]
        other = register_user("Outro")
        assert requests.get(f"{API}/wallet/topups/{t['id']}", headers=H(other)).status_code == 404
        assert wallet(u)["balance"] == 0
        for amt in [10, 2000]:
            assert requests.post(f"{API}/wallet/topups", headers=H(u), json={"amount": amt, "payment_method": "card"}).status_code == 200


# Regression
class TestRegression:
    def test_login_and_me(self):
        u = register_user("Login")
        r = requests.post(f"{API}/auth/login", json={"email": u["email"], "password": "Senha@1234"})
        assert r.status_code == 200
        me = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
        assert me.status_code == 200 and me.json()["email"] == u["email"]
        assert requests.get(f"{API}/orders", headers=H(u)).json() == []
