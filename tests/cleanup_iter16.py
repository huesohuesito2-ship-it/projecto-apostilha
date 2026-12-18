# Cleanup of iteration-16 temp data (by id only)
import os, requests
B = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
s = requests.Session()
r = s.post(f"{B}/api/auth/login", json={"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"})
tok = r.json().get("token") or r.json().get("access_token")
if tok:
    s.headers["Authorization"] = f"Bearer {tok}"
aps = s.get(f"{B}/api/admin/apostilas").json()
aps = aps if isinstance(aps, list) else aps.get("items", [])
for a in aps:
    if a["title"].startswith("TMPFIT"):
        print("del apostila", a["id"], a["title"], s.delete(f"{B}/api/admin/apostilas/{a['id']}").status_code)
targets = {"PC-PE", "Prefeitura de Aparecida de Goiânia – Educação",
           "Secretaria Municipal de Educação de São José dos Campos – Professor de Ensino Fundamental II"}
for c in s.get(f"{B}/api/admin/concursos").json():
    if c["name"] in targets or c["name"].startswith("TEST_Iter16"):
        if c.get("is_virtual"):
            print("virtual (no doc)", c["name"]); continue
        print("del concurso", c["id"], c["name"], s.delete(f"{B}/api/admin/concursos/{c['id']}").status_code)
print("remaining apostilas:", [a["title"] for a in s.get(f"{B}/api/apostilas").json()])
print("remaining concursos:", [(c["name"], c.get("short_name")) for c in s.get(f"{B}/api/concursos").json()])
