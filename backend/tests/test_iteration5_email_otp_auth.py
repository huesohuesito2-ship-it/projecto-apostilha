# Iteration 5: e-mail OTP signup verification + forgot/reset password via 6-digit code
import os
import subprocess
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "donas", "password": "Ads102030@"}
VERIFIED = {"email": "aluno.teste@example.com", "password": "Aluno@12345"}


def set_code(email, purpose, code):
    env = {**os.environ, "PYTHONPATH": "/app/backend"}
    r = subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, purpose, code],
                       cwd="/app/backend", env=env, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def new_email():
    return f"test_{uuid.uuid4().hex[:10]}@example.com"


def register(email, pw="Senha@1234", name="TEST_ Usuario Teste"):
    return requests.post(f"{API}/auth/register", json={"name": name, "email": email, "password": pw})


def delete_user(email):
    env = {**os.environ, "PYTHONPATH": "/app/backend"}
    code = ("import sys,asyncio;sys.path.insert(0,'/app/backend');from dotenv import load_dotenv;"
            "load_dotenv('/app/backend/.env');import server\n"
            "async def m(e):\n await server.db.users.delete_one({'email':e,'role':'user'});"
            "await server.db.auth_codes.delete_many({'email':e})\n"
            "asyncio.run(m(sys.argv[1]))")
    subprocess.run(["python3", "-c", code, email], cwd="/app/backend", env=env, capture_output=True)


@pytest.fixture(scope="module")
def created():
    emails = []
    yield emails
    for e in emails:
        delete_user(e)


# Register validation
class TestRegister:
    def test_short_password_422(self, created):
        r = register(new_email(), pw="abc123")
        assert r.status_code == 422

    def test_single_name_400(self, created):
        r = register(new_email(), name="Fulano")
        assert r.status_code == 400

    def test_existing_verified_email_400(self):
        r = register(VERIFIED["email"])
        assert r.status_code == 400

    def test_register_returns_no_token(self, created):
        e = new_email(); created.append(e)
        r = register(e)
        assert r.status_code == 200
        d = r.json()
        assert d["verification_required"] is True and d["email"] == e
        assert "token" not in d
        assert "access_token" not in r.cookies


# Verify, resend, login gating
class TestVerifyFlow:
    def test_full_verify_flow(self, created):
        e = new_email(); created.append(e)
        assert register(e).status_code == 200
        # unverified login -> 403
        r = requests.post(f"{API}/auth/login", json={"email": e, "password": "Senha@1234"})
        assert r.status_code == 403 and r.json()["detail"] == "EMAIL_NAO_VERIFICADO"
        # wrong password on unverified -> 401
        r = requests.post(f"{API}/auth/login", json={"email": e, "password": "Wrong@1234"})
        assert r.status_code == 401
        # resend immediately -> 429 cooldown
        r = requests.post(f"{API}/auth/resend-code", json={"email": e})
        assert r.status_code == 429
        # wrong code
        set_code(e, "verify", "123456")
        r = requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "000000"})
        assert r.status_code == 400
        # right code
        r = requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "123456"})
        assert r.status_code == 200
        d = r.json()
        assert d["token"] and d["user"]["email"] == e and d["user"]["role"] == "user"
        assert "access_token" in r.cookies
        # /me with bearer
        me = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {d['token']}"})
        assert me.status_code == 200 and me.json()["email"] == e
        assert "password_hash" not in me.json()
        # single use
        r = requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "123456"})
        assert r.status_code == 400
        # login now works
        r = requests.post(f"{API}/auth/login", json={"email": e, "password": "Senha@1234"})
        assert r.status_code == 200 and r.json()["token"]
        # re-register verified -> 400
        assert register(e).status_code == 400
        # resend for verified user is no-op ok
        assert requests.post(f"{API}/auth/resend-code", json={"email": e}).status_code == 200

    def test_resend_after_cooldown(self, created):
        e = new_email(); created.append(e)
        register(e)
        set_code(e, "verify", "111111")  # resets cooldown
        r = requests.post(f"{API}/auth/resend-code", json={"email": e})
        assert r.status_code == 200
        # old code now invalid (new code issued)
        r = requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "111111"})
        assert r.status_code == 400

    def test_five_wrong_attempts_invalidates(self, created):
        e = new_email(); created.append(e)
        register(e)
        set_code(e, "verify", "222222")
        for _ in range(5):
            assert requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "999999"}).status_code == 400
        r = requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "222222"})
        assert r.status_code == 400

    def test_resend_unknown_email_ok(self):
        r = requests.post(f"{API}/auth/resend-code", json={"email": new_email()})
        assert r.status_code == 200

    def test_ignored_extra_fields(self):
        r = requests.post(f"{API}/auth/resend-code", json={"email": new_email(), "to": "x@evil.com", "html": "<b>x</b>", "subject": "hi"})
        assert r.status_code == 200


# Forgot / reset
class TestForgotReset:
    def test_forgot_no_leak(self):
        a = requests.post(f"{API}/auth/forgot-password", json={"email": new_email()})
        assert a.status_code == 200
        assert a.json()["ok"] is True and "message" in a.json()

    def test_reset_flow(self, created):
        e = new_email(); created.append(e)
        register(e, pw="OldPass@123")
        set_code(e, "verify", "333333")
        assert requests.post(f"{API}/auth/verify-email", json={"email": e, "code": "333333"}).status_code == 200
        b = requests.post(f"{API}/auth/forgot-password", json={"email": e})
        assert b.status_code == 200
        unknown = requests.post(f"{API}/auth/forgot-password", json={"email": new_email()})
        assert b.json() == unknown.json()
        set_code(e, "reset", "444444")
        # short password
        r = requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "444444", "new_password": "short"})
        assert r.status_code == 422
        # wrong code
        r = requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "000000", "new_password": "NewPass@123"})
        assert r.status_code == 400
        r = requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "444444", "new_password": "NewPass@123"})
        assert r.status_code == 200 and r.json()["ok"] is True
        # single use
        r = requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "444444", "new_password": "Other@1234"})
        assert r.status_code == 400
        assert requests.post(f"{API}/auth/login", json={"email": e, "password": "NewPass@123"}).status_code == 200
        assert requests.post(f"{API}/auth/login", json={"email": e, "password": "OldPass@123"}).status_code == 401

    def test_reset_five_attempts(self, created):
        e = new_email(); created.append(e)
        register(e)
        requests.post(f"{API}/auth/forgot-password", json={"email": e})
        set_code(e, "reset", "555555")
        for _ in range(5):
            requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "999999", "new_password": "NewPass@123"})
        r = requests.post(f"{API}/auth/reset-password", json={"email": e, "code": "555555", "new_password": "NewPass@123"})
        assert r.status_code == 400


# Regression
class TestRegression:
    def test_admin_login_and_me(self):
        r = requests.post(f"{API}/auth/login", json=ADMIN)
        assert r.status_code == 200
        tok = r.json()["token"]
        assert r.json()["user"]["role"] == "admin"
        me = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {tok}"})
        assert me.status_code == 200 and me.json()["role"] == "admin"
        assert requests.get(f"{API}/admin/dashboard", headers={"Authorization": f"Bearer {tok}"}).status_code == 200

    def test_verified_test_user_login(self):
        r = requests.post(f"{API}/auth/login", json=VERIFIED)
        assert r.status_code == 200
        sc = r.headers.get("set-cookie", "").lower()
        assert "httponly" in sc and "secure" in sc
