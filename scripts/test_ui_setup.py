import json, subprocess, uuid, requests
API = "http://localhost:8001/api"
def reg(first, ref=None):
    email = f"test_{uuid.uuid4().hex[:10]}@example.com"
    b = {"name": f"{first} Teste Lima", "email": email, "password": "Senha@1234"}
    if ref: b["ref"] = ref
    assert requests.post(f"{API}/auth/register", json=b).status_code == 200
    subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, "verify", "123456"], check=True)
    d = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"}).json()
    return {"email": email, "token": d["token"], "id": d["user"]["id"]}
r = reg("Mariana")
code = requests.get(f"{API}/wallet", headers={"Authorization": f"Bearer {r['token']}"}).json()["referral_code"]
b = reg("Bruno", ref=code)
subprocess.run(["python3", "/app/scripts/test_wallet_helper.py", "credit", r["id"], "75"], check=True)
print(json.dumps({"referrer": r, "code": code, "referred": b}))
