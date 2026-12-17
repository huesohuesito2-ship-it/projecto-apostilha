# Probe edge behaviours of concursos (manual run, self-cleaning)
import os
import requests

B = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
s = requests.Session()
s.headers["Authorization"] = "Bearer " + s.post(f"{B}/api/auth/login", json={"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}).json()["token"]
aps, cons = [], []
try:
    # 1. rename concurso that has apostilas
    c = s.post(f"{B}/api/admin/concursos", json={"name": "TEST_Ren A"}).json(); cons.append(c["id"])
    a = s.post(f"{B}/api/admin/apostilas", json={"title": "TEST_x", "organization": "TEST_Ren A", "role_target": "Cargo", "description": "d", "price": 10, "is_published": True}).json(); aps.append(a["id"])
    r = s.put(f"{B}/api/admin/concursos/{c['id']}", json={"name": "TEST_Ren B"}).json()
    print("rename -> slug", r["slug"], "count", r["apostila_count"])
    ap = [x for x in s.get(f"{B}/api/admin/apostilas").json() if x["id"] == a["id"]][0]
    print("apostila org", ap["organization"], "org_slug", ap["org_slug"])
    print("public by concurso slug", requests.get(f"{B}/api/concursos/{r['slug']}").status_code)

    # 2. virtual concurso with custom org_slug
    a2 = s.post(f"{B}/api/admin/apostilas", json={"title": "TEST_y", "organization": "TEST_Virt Org", "role_target": "Cargo", "description": "d", "price": 10, "is_published": True, "org_slug": "tvo"}).json(); aps.append(a2["id"])
    v = [x for x in requests.get(f"{B}/api/concursos").json() if x["name"] == "TEST_Virt Org"][0]
    print("virtual slug", v["slug"], v["id"])
    r = s.put(f"{B}/api/admin/concursos/{v['id']}", json={"name": "TEST_Virt Org", "description": "cfg"})
    nv = r.json(); cons.append(nv["id"])
    print("after config slug", nv["slug"], "old slug public:", requests.get(f"{B}/api/concursos/tvo").status_code)

    # 3. upload txt to virtual -> orphan doc?
    a3 = s.post(f"{B}/api/admin/apostilas", json={"title": "TEST_z", "organization": "TEST_Virt Two", "role_target": "Cargo", "description": "d", "price": 10, "is_published": True}).json(); aps.append(a3["id"])
    r = s.post(f"{B}/api/admin/concursos/virtual:test-virt-two/upload-banner", params={"name": "TEST_Virt Two"}, files={"file": ("a.txt", b"x", "text/plain")})
    print("txt to virtual", r.status_code)
    lst = [x for x in s.get(f"{B}/api/admin/concursos").json() if x["name"] == "TEST_Virt Two"]
    print("virtual two now", [(x["id"], x["is_virtual"]) for x in lst])
    for x in lst:
        if not x["is_virtual"]:
            cons.append(x["id"])

    # 4. PUT virtual id with a different name
    r = s.put(f"{B}/api/admin/concursos/virtual:test-virt-two-x", json={"name": "TEST_Ghost"})
    print("put unknown virtual w/ name", r.status_code, r.text[:120])
    if r.status_code == 200:
        cons.append(r.json()["id"])
finally:
    for i in aps:
        s.delete(f"{B}/api/admin/apostilas/{i}")
    for i in cons:
        print("del", i, s.delete(f"{B}/api/admin/concursos/{i}").status_code)
    left = [x["name"] for x in s.get(f"{B}/api/admin/concursos").json() if x["name"].startswith("TEST_")]
    print("leftover TEST_", left)
