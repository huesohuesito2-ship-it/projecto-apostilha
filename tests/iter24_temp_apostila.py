# Helper: create/update/delete a TEMP empty apostila for iteration 24 layout checks
import os, sys, json, requests
BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
s = requests.Session()
r = s.post(f"{BASE}/api/auth/login", json={"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"})
assert r.status_code == 200, r.text
s.headers["Authorization"] = f"Bearer {r.json()['token']}"
base = {"title": "TEST_Apostila Vazia", "organization": "TEST Orgvazia", "role_target": "TEST Cargo", "price": 29.9, "is_published": True}
cmd = sys.argv[1]
if cmd == "create":
    r = s.post(f"{BASE}/api/admin/apostilas", json=base)
    print(r.status_code, json.dumps(r.json(), ensure_ascii=False))
elif cmd == "update":
    r = s.put(f"{BASE}/api/admin/apostilas/{sys.argv[2]}", json={**base, "last_update": sys.argv[3], "manual_fields": ["last_update"]})
    print(r.status_code, json.dumps(r.json(), ensure_ascii=False))
elif cmd == "delete":
    r = s.delete(f"{BASE}/api/admin/apostilas/{sys.argv[2]}")
    print(r.status_code, r.text)
    print("GET after:", s.get(f"{BASE}/api/apostilas/{sys.argv[2]}").status_code)
elif cmd == "full":
    r = s.put(f"{BASE}/api/admin/apostilas/{sys.argv[2]}", json={**base, "banca": "FGV", "salary": 4500.5, "vacancies": 300, "education_level": "Médio", "edital_status": "Edital publicado", "prova_date": "Agosto/2026", "workload_hours": 120, "pages": 300, "last_update": "Março/2026", "info_custom": True, "manual_fields": ["last_update", "pages"], "differentials": ["TEST diff"], "summary": ["TEST tópico"]})
    print(r.status_code, json.dumps(r.json(), ensure_ascii=False)[:300])
