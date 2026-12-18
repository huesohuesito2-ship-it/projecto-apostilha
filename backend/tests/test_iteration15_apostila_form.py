# Iteration 15: simplified apostila form backend (inheritance, propagation, auto fields, defaults, concurso editais, migration)
import asyncio
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"email": "admin@concursoaprova.com.br", "password": "Admin@2026!"}
RUN = uuid.uuid4().hex[:6]
CREATED_AP, CREATED_CO = [], []


@pytest.fixture(scope="module")
def s():
    ses = requests.Session()
    r = ses.post(f"{API}/auth/login", json=ADMIN)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    d = r.json()
    ses.headers.update({"Authorization": f"Bearer {d.get('token') or d.get('access_token')}"})
    yield ses
    for i in CREATED_AP:
        ses.delete(f"{API}/admin/apostilas/{i}")
    for i in CREATED_CO:
        ses.delete(f"{API}/admin/concursos/{i}")


def ap_payload(org, **kw):
    p = {"title": f"TEST_ap {RUN} {uuid.uuid4().hex[:4]}", "organization": org, "role_target": f"TEST cargo {uuid.uuid4().hex[:4]}",
         "price": 39.9, "is_published": True, "summary": ["M1", "M2", "M3"], "badge": ""}
    p.update(kw)
    return p


def get_ap(s, aid):
    return next(a for a in s.get(f"{API}/admin/apostilas").json() if a["id"] == aid)


@pytest.fixture(scope="module")
def concurso(s):
    r = s.post(f"{API}/admin/concursos", json={"name": f"TEST_Concurso {RUN}", "banca": "BANCA1", "edital_status": "Previsto",
                                               "prova_date": "Agosto/2027", "education_level": "Médio"})
    assert r.status_code == 200, r.text
    c = r.json()
    CREATED_CO.append(c["id"])
    return c


# --- Required fields / validation
class TestValidation:
    def test_missing_cargo(self, s, concurso):
        r = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], role_target=""))
        assert r.status_code == 400 and "Cargo" in r.json()["detail"]

    def test_original_price_le_price(self, s, concurso):
        r = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], original_price=10))
        assert r.status_code == 400

    def test_minimal_required_only(self, s, concurso):
        r = s.post(f"{API}/admin/apostilas", json={"title": f"TEST_min {RUN}", "organization": concurso["name"],
                                                   "role_target": "TEST min", "price": 10})
        assert r.status_code == 200, r.text
        CREATED_AP.append(r.json()["id"])


# --- Inheritance + auto fields + propagation
class TestInheritance:
    def test_inherit_and_custom_then_propagate(self, s, concurso):
        r1 = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], banca="IGNORED"))
        assert r1.status_code == 200, r1.text
        a1 = r1.json(); CREATED_AP.append(a1["id"])
        assert a1["banca"] == "BANCA1" and a1["info_custom"] is False
        assert a1["modules_count"] == 3 and a1["last_update"] == "Dezembro/2026" and a1["pages"] == 0
        r2 = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], info_custom=True, banca="CUSTOMB",
                                                              edital_status="X", prova_date="Y", education_level="Z"))
        a2 = r2.json(); CREATED_AP.append(a2["id"])
        g2 = get_ap(s, a2["id"])
        assert g2["info_custom"] is True and g2["banca"] == "CUSTOMB" and g2["education_level"] == "Z"
        # propagate
        r = s.put(f"{API}/admin/concursos/{concurso['id']}", json={"name": concurso["name"], "banca": "BANCA2",
                  "edital_status": "Publicado", "prova_date": "Mar/2028", "education_level": "Superior"})
        assert r.status_code == 200 and r.json()["banca"] == "BANCA2"
        p1 = s.get(f"{API}/apostilas/by-path/{a1['org_slug']}/{a1['role_slug']}").json()
        assert p1["banca"] == "BANCA2" and p1["prova_date"] == "Mar/2028" and p1["education_level"] == "Superior"
        p2 = s.get(f"{API}/apostilas/by-path/{a2['org_slug']}/{a2['role_slug']}").json()
        assert p2["banca"] == "CUSTOMB"

    def test_manual_pages_survive_pdf_upload(self, s, concurso):
        r = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], pages=123, manual_fields=["pages"]))
        a = r.json(); CREATED_AP.append(a["id"])
        assert a["pages"] == 123
        with open("/tmp/test7.pdf", "rb") as f:
            u = s.post(f"{API}/admin/apostilas/{a['id']}/upload-pdf", files={"file": ("x.pdf", f, "application/pdf")})
        assert u.status_code == 200 and u.json()["pages"] is None
        assert get_ap(s, a["id"])["pages"] == 123

    def test_auto_pages_from_pdf(self, s, concurso):
        a = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], pages=55)).json(); CREATED_AP.append(a["id"])
        assert a["pages"] == 0
        with open("/tmp/test7.pdf", "rb") as f:
            u = s.post(f"{API}/admin/apostilas/{a['id']}/upload-pdf", files={"file": ("x.pdf", f, "application/pdf")})
        assert u.json()["pages"] == 7 and get_ap(s, a["id"])["pages"] == 7
        # later save without manual keeps pdf pages
        s.put(f"{API}/admin/apostilas/{a['id']}", json=ap_payload(concurso["name"], title=a["title"], role_target=a["role_target"], pages=0))
        assert get_ap(s, a["id"])["pages"] == 7

    def test_manual_modules_and_last_update(self, s, concurso):
        a = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"], modules_count=42, last_update="Jan/2020",
                                                             manual_fields=["modules_count", "last_update"])).json()
        CREATED_AP.append(a["id"])
        assert a["modules_count"] == 42 and a["last_update"] == "Jan/2020"


# --- Defaults
class TestDefaults:
    def test_defaults_roundtrip(self, s):
        orig = s.get(f"{API}/admin/settings/apostila-defaults").json()
        try:
            r = s.put(f"{API}/admin/settings/apostila-defaults", json={"bonus_items": ["B1", " ", "B2"], "differentials": ["D1"]})
            assert r.status_code == 200 and r.json() == {"bonus_items": ["B1", "B2"], "differentials": ["D1"]}
            assert s.get(f"{API}/admin/settings/apostila-defaults").json()["bonus_items"] == ["B1", "B2"]
        finally:
            s.put(f"{API}/admin/settings/apostila-defaults", json=orig)

    def test_defaults_requires_admin(self):
        assert requests.get(f"{API}/admin/settings/apostila-defaults").status_code in (401, 403)


# --- Concurso editais
class TestEditais:
    def test_editais_flow(self, s, concurso):
        ids = []
        for fn, nm in (("edA.pdf", "Edital de Abertura"), ("edB.pdf", "Edital Consolidado")):
            with open(f"/tmp/{fn}", "rb") as f:
                r = s.post(f"{API}/admin/concursos/{concurso['id']}/editais", files={"file": (fn, f, "application/pdf")}, data={"name": nm})
            assert r.status_code == 200, r.text
            ids.append(r.json()["edital"]["id"])
        with open("/tmp/notpdf.txt", "rb") as f:
            bad = s.post(f"{API}/admin/concursos/{concurso['id']}/editais", files={"file": ("x.txt", f, "text/plain")})
        assert bad.status_code == 400
        with open("/tmp/notpdf.txt", "rb") as f:
            bad2 = s.post(f"{API}/admin/concursos/{concurso['id']}/editais", files={"file": ("fake.pdf", f, "application/pdf")})
        assert bad2.status_code == 400
        assert s.put(f"{API}/admin/concursos/{concurso['id']}/editais/{ids[0]}", json={"name": "Abertura renomeado"}).status_code == 200
        a = s.post(f"{API}/admin/apostilas", json=ap_payload(concurso["name"])).json(); CREATED_AP.append(a["id"])
        pub = s.get(f"{API}/apostilas/by-path/{a['org_slug']}/{a['role_slug']}").json()
        names = [e["name"] for e in pub["editais"]]
        assert "Abertura renomeado" in names and "Edital Consolidado" in names
        assert "edital_path" not in pub
        slug = next(c for c in s.get(f"{API}/admin/concursos").json() if c["id"] == concurso["id"])["slug"]
        d = requests.get(f"{API}/concursos/{slug}/editais/{ids[1]}")
        assert d.status_code == 200 and d.headers["content-type"].startswith("application/pdf") and d.content.startswith(b"%PDF")
        assert s.delete(f"{API}/admin/concursos/{concurso['id']}/editais/{ids[1]}").status_code == 200
        pub = s.get(f"{API}/apostilas/by-path/{a['org_slug']}/{a['role_slug']}").json()
        assert len(pub["editais"]) == 1
        assert requests.get(f"{API}/concursos/{slug}/editais/{ids[1]}").status_code == 404

    def test_edital_requires_admin(self, concurso):
        with open("/tmp/edA.pdf", "rb") as f:
            r = requests.post(f"{API}/admin/concursos/{concurso['id']}/editais", files={"file": ("a.pdf", f, "application/pdf")})
        assert r.status_code in (401, 403)

    def test_seeded_apostila_has_no_editais(self, s):
        a = next(x for x in s.get(f"{API}/admin/apostilas").json() if x["organization"] == "INSS")
        pub = requests.get(f"{API}/apostilas/by-path/{a['org_slug']}/{a['role_slug']}").json()
        assert pub["editais"] == []


# --- Migration on scratch DB with mocked storage
class TestMigration:
    def test_migrate_idempotent(self, monkeypatch):
        import sys
        sys.path.insert(0, "/app/backend")
        from motor.motor_asyncio import AsyncIOMotorClient
        import concursos as cm
        from datetime import datetime, timezone
        blobs = {"p/a1.pdf": b"%PDF-SAME", "p/a2.pdf": b"%PDF-SAME", "p/b.pdf": b"%PDF-DIFF"}
        monkeypatch.setattr(cm, "get_object", lambda p: (blobs[p], "application/pdf"))
        now = lambda: datetime.now(timezone.utc).isoformat()

        async def run():
            cli = AsyncIOMotorClient("mongodb://localhost:27017")
            db = cli[f"TEST_scratch_{RUN}"]
            base = lambda i, **k: {"id": i, "organization": "OrgM", "org_slug": "orgm", "title": i, **k}
            seed = [base("a1", banca="CESPE", edital_status="Previsto", edital_path="p/a1.pdf", edital_filename="ed.pdf", edital_size=9),
                    base("a2", banca="CESPE", edital_status="Previsto", edital_path="p/a2.pdf", edital_filename="ed2.pdf", edital_size=9),
                    base("a3", banca="FGV", edital_status="Previsto", edital_path="p/b.pdf", edital_filename="other.pdf", edital_size=9),
                    {"id": "n1", "organization": "NoInfo", "title": "n1"}]
            await db.apostilas.insert_many([x.copy() for x in seed])
            try:
                await cm.migrate_catalog(db, now)
                c1 = await db.concursos.find_one({"name": "OrgM"}, {"_id": 0})
                await cm.migrate_catalog(db, now)
                c2 = await db.concursos.find_one({"name": "OrgM"}, {"_id": 0})
                aps = {a["id"]: a async for a in db.apostilas.find({}, {"_id": 0})}
                n_conc = await db.concursos.count_documents({})
                ed_a3 = await cm.concurso_editais_for(db, aps["a3"])
                return c1, c2, aps, n_conc, ed_a3
            finally:
                await cli.drop_database(f"TEST_scratch_{RUN}")
                cli.close()

        c1, c2, aps, n_conc, ed_a3 = asyncio.new_event_loop().run_until_complete(run())
        assert n_conc == 1, "NoInfo org must not create concurso"
        assert c1["banca"] == "CESPE" and c1["slug"] == "orgm"
        assert len(c1["editais"]) == 2, c1["editais"]
        assert [e["id"] for e in c1["editais"]] == [e["id"] for e in c2["editais"]], "not idempotent"
        assert aps["a1"]["info_custom"] is False and aps["a2"]["info_custom"] is False and aps["a3"]["info_custom"] is True
        for s0 in [{"id": "a1", "banca": "CESPE", "edital_path": "p/a1.pdf"}, {"id": "a3", "banca": "FGV", "edital_path": "p/b.pdf"}]:
            for k, v in s0.items():
                assert aps[s0["id"]][k] == v
        assert set(aps["a1"]) - {"_id"} == {"id", "organization", "org_slug", "title", "banca", "edital_status", "edital_path",
                                            "edital_filename", "edital_size", "info_custom", "edital_sha256"}
        assert "info_custom" not in aps["n1"]
        assert len(ed_a3) == 2
