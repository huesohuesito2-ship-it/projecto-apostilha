# Iteration 7: Simulados (mock exams) feature - public listing, access control, attempts, grading, ranking, admin CRUD, CSV import, orders
import os
import io
import uuid
import subprocess
from datetime import datetime, timezone, timedelta

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
FREE_ID = "8af369fc-2f73-4b2a-98d5-03d4a5c6e1c1"
PAID_ID = "5a8e341b-9d39-4a4f-8b7e-ef2af29a1bd9"

mdb = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
CREATED = {"users": [], "sims": [], "orders": [], "attempts_users": []}


def login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    s = requests.Session()
    s.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return s


@pytest.fixture(scope="module")
def admin():
    return login("donas", "Ads102030@")


@pytest.fixture(scope="module")
def aluno():
    return login("aluno.teste@example.com", "Aluno@12345")


@pytest.fixture(scope="module")
def test_user():
    email = f"test_sim_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": "TEST_Sim Aluno", "email": email, "password": "Teste@12345"})
    assert r.status_code in (200, 201), r.text
    subprocess.run(["python3", "/app/scripts/set_auth_code.py", email, "verify", "123456"], check=True)
    r = requests.post(f"{API}/auth/verify-email", json={"email": email, "code": "123456"})
    assert r.status_code == 200, r.text
    u = mdb.users.find_one({"email": email})
    CREATED["users"].append(u["id"])
    s = requests.Session()
    s.headers["Authorization"] = f"Bearer {r.json()['token']}"
    s.uid = u["id"]
    return s


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for uid in CREATED["users"]:
        mdb.sim_attempts.delete_many({"user_id": uid})
        mdb.orders.delete_many({"user_id": uid})
        mdb.users.delete_one({"id": uid})
    for sid in CREATED["sims"]:
        mdb.sim_questions.delete_many({"simulado_id": sid})
        mdb.sim_attempts.delete_many({"simulado_id": sid})
        mdb.simulados.delete_one({"id": sid})


# Public listing
class TestPublic:
    def test_list(self):
        r = requests.get(f"{API}/simulados")
        assert r.status_code == 200
        ids = {d["id"]: d for d in r.json()}
        assert FREE_ID in ids and PAID_ID in ids
        assert ids[FREE_ID]["question_count"] == 12 and ids[FREE_ID]["price"] == 0
        assert ids[PAID_ID]["question_count"] == 8 and ids[PAID_ID]["price"] == 19.9
        assert ids[FREE_ID]["has_access"] is False  # guest

    def test_search_and_filter(self):
        r = requests.get(f"{API}/simulados", params={"q": "polícia"})
        assert [d["id"] for d in r.json()] == [PAID_ID]
        r = requests.get(f"{API}/simulados", params={"organization": "Conhecimentos Gerais"})
        assert [d["id"] for d in r.json()] == [FREE_ID]

    def test_detail_no_leak(self):
        r = requests.get(f"{API}/simulados/{FREE_ID}")
        assert r.status_code == 200
        assert "questions" not in r.json()
        assert requests.get(f"{API}/simulados/nope").status_code == 404

    def test_guest_start_401(self):
        assert requests.post(f"{API}/simulados/{FREE_ID}/start").status_code == 401


# Attempt flow
class TestAttempt:
    def test_paid_forbidden(self, test_user):
        r = test_user.post(f"{API}/simulados/{PAID_ID}/start")
        assert r.status_code == 403

    def test_full_attempt(self, test_user):
        r = test_user.post(f"{API}/simulados/{FREE_ID}/start")
        assert r.status_code == 200
        aid = r.json()["attempt_id"]
        # same open attempt returned
        assert test_user.post(f"{API}/simulados/{FREE_ID}/start").json()["attempt_id"] == aid
        att = test_user.get(f"{API}/attempts/{aid}").json()
        assert att["status"] == "in_progress"
        assert len(att["questions"]) == 12
        for q in att["questions"]:
            assert "correct" not in q and "explanation" not in q
        assert 0 < att["seconds_left"] <= 1800
        qids = [q["id"] for q in att["questions"]]
        truth = {q["id"]: q["correct"] for q in mdb.sim_questions.find({"simulado_id": FREE_ID})}
        # 5 correct, 3 wrong, 4 blank
        answers = {qid: truth[qid] for qid in qids[:5]}
        answers.update({qid: (truth[qid] + 1) % 5 for qid in qids[5:8]})
        r = test_user.put(f"{API}/attempts/{aid}/answers", json={"answers": answers, "marked": [qids[0], "bogus"]})
        assert r.status_code == 200
        att = test_user.get(f"{API}/attempts/{aid}").json()
        assert len(att["answers"]) == 8 and att["marked"] == [qids[0]]
        # other user cannot see attempt
        r = test_user.post(f"{API}/attempts/{aid}/finish", json={"answers": answers, "marked": []})
        assert r.status_code == 200
        res = test_user.get(f"{API}/attempts/{aid}").json()
        assert res["status"] == "finished"
        assert (res["correct_count"], res["wrong_count"], res["blank_count"], res["total"]) == (5, 3, 4, 12)
        assert res["score"] == round(100 * 5 / 12, 1)
        assert all("correct" in q and "explanation" in q for q in res["questions"])
        assert sum(d["total"] for d in res["by_discipline"]) == 12
        # ranking & history
        rk = test_user.get(f"{API}/simulados/{FREE_ID}/ranking").json()
        assert rk["my_position"] is not None
        hist = test_user.get(f"{API}/me/attempts").json()
        assert hist[0]["id"] == aid and hist[0]["simulado_title"].startswith("[EXEMPLO]")
        # saving after finish does not change
        r = test_user.put(f"{API}/attempts/{aid}/answers", json={"answers": {}, "marked": []})
        assert r.json()["status"] == "finished"

    def test_attempt_other_user_404(self, aluno, test_user):
        aid = test_user.post(f"{API}/simulados/{FREE_ID}/start").json()["attempt_id"]
        assert aluno.get(f"{API}/attempts/{aid}").status_code == 404
        test_user.post(f"{API}/attempts/{aid}/finish", json={"answers": {}, "marked": []})

    def test_invalid_answer_value(self, test_user):
        aid = test_user.post(f"{API}/simulados/{FREE_ID}/start").json()["attempt_id"]
        qid = test_user.get(f"{API}/attempts/{aid}").json()["questions"][0]["id"]
        r = test_user.put(f"{API}/attempts/{aid}/answers", json={"answers": {qid: "x"}, "marked": []})
        assert r.status_code in (200, 400, 422), f"non-int answer gives {r.status_code}"
        test_user.post(f"{API}/attempts/{aid}/finish", json={"answers": {}, "marked": []})


# Paid order + approval
class TestPaidOrder:
    def test_buy_approve_start(self, test_user, admin):
        r = test_user.post(f"{API}/orders", json={"simulado_id": PAID_ID, "payment_method": "pix"})
        assert r.status_code == 200, r.text
        data = r.json()
        order = data.get("order", data)
        oid = order["id"]
        assert order.get("simulado_id") == PAID_ID and order.get("item_type") == "simulado"
        assert test_user.post(f"{API}/orders", json={"simulado_id": FREE_ID, "payment_method": "pix"}).status_code == 400
        assert test_user.post(f"{API}/orders", json={"payment_method": "pix"}).status_code == 400
        assert test_user.post(f"{API}/simulados/{PAID_ID}/start").status_code == 403
        assert admin.post(f"{API}/admin/orders/{oid}/approve").status_code == 200
        assert test_user.get(f"{API}/simulados/{PAID_ID}").json()["has_access"] is True
        r = test_user.post(f"{API}/simulados/{PAID_ID}/start")
        assert r.status_code == 200
        test_user.post(f"{API}/attempts/{r.json()['attempt_id']}/finish", json={"answers": {}, "marked": []})
        assert test_user.post(f"{API}/orders", json={"simulado_id": PAID_ID, "payment_method": "pix"}).status_code == 400

    def test_apostila_order_regression(self, test_user):
        aps = requests.get(f"{API}/apostilas").json()
        r = test_user.post(f"{API}/orders", json={"apostila_id": aps[0]["id"], "payment_method": "card"})
        assert r.status_code == 200, r.text
        data = r.json()
        order = data.get("order", data)
        assert order["apostila_id"] == aps[0]["id"]
        assert any(o["id"] == order["id"] for o in test_user.get(f"{API}/orders").json())


# Admin CRUD + CSV
class TestAdmin:
    def test_non_admin_forbidden(self, test_user):
        assert test_user.get(f"{API}/admin/simulados").status_code in (401, 403)

    def test_crud_and_import(self, admin):
        r = admin.post(f"{API}/admin/simulados", json={"title": "TEST_Simulado", "organization": "TEST_Org", "price": 9.9, "duration_minutes": 1, "is_published": True})
        assert r.status_code == 200
        sid = r.json()["id"]
        CREATED["sims"].append(sid)
        q = {"discipline": "Mat", "statement": "1+1?", "options": ["1", "2", "3", "4", "5"], "correct": 1, "explanation": "dois"}
        r = admin.post(f"{API}/admin/simulados/{sid}/questions", json=q)
        assert r.status_code == 200
        qid = r.json()["id"]
        assert admin.post(f"{API}/admin/simulados/{sid}/questions", json={**q, "correct": 4, "options": ["a", "b"]}).status_code == 400
        assert admin.put(f"{API}/admin/questions/{qid}", json={**q, "statement": "2+2?", "correct": 3}).status_code == 200
        qs = admin.get(f"{API}/admin/simulados/{sid}/questions").json()
        assert qs[0]["statement"] == "2+2?" and qs[0]["correct"] == 3
        tpl = admin.get(f"{API}/admin/simulados-template.csv")
        assert tpl.status_code == 200 and "disciplina;enunciado" in tpl.text
        csv_text = ("disciplina;enunciado;alternativa_a;alternativa_b;alternativa_c;alternativa_d;alternativa_e;gabarito;comentario\n"
                    "Port;Q1;a;b;c;d;e;C;com\nPort;Q2;a;b;c;d;e;A;\nPort;;a;b;c;d;e;Z;bad\n")
        r = admin.post(f"{API}/admin/simulados/{sid}/import", files={"file": ("q.csv", io.BytesIO(csv_text.encode()), "text/csv")})
        assert r.status_code == 200
        assert r.json()["imported"] == 2 and r.json()["error_count"] == 1 and "Linha 4" in r.json()["errors"][0]
        qs = admin.get(f"{API}/admin/simulados/{sid}/questions").json()
        assert len(qs) == 3 and qs[1]["correct"] == 2 and [x["order"] for x in qs] == [1, 2, 3]
        assert admin.delete(f"{API}/admin/questions/{qs[2]['id']}").status_code == 200
        assert len(admin.get(f"{API}/admin/simulados/{sid}/questions").json()) == 2
        # update price 0 + unpublish
        r = admin.put(f"{API}/admin/simulados/{sid}", json={"title": "TEST_Simulado", "organization": "TEST_Org", "price": 0, "duration_minutes": 1, "is_published": False})
        assert r.status_code == 200 and r.json()["price"] == 0
        assert sid not in [d["id"] for d in requests.get(f"{API}/simulados").json()]
        r = admin.put(f"{API}/admin/simulados/{sid}", json={"title": "TEST_Simulado", "organization": "TEST_Org", "price": 0, "duration_minutes": 1, "is_published": True})
        assert sid in [d["id"] for d in requests.get(f"{API}/simulados").json()]

    def test_timer_expiry_and_soft_delete(self, admin, test_user):
        sid = CREATED["sims"][0]
        aid = test_user.post(f"{API}/simulados/{sid}/start").json()["attempt_id"]
        past = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
        mdb.sim_attempts.update_one({"id": aid}, {"$set": {"started_at": past}})
        att = test_user.get(f"{API}/attempts/{aid}").json()
        assert att["status"] == "finished" and att["blank_count"] == 2
        # new start creates a new attempt
        aid2 = test_user.post(f"{API}/simulados/{sid}/start").json()["attempt_id"]
        assert aid2 != aid
        assert admin.delete(f"{API}/admin/simulados/{sid}").status_code == 200
        assert sid not in [d["id"] for d in requests.get(f"{API}/simulados").json()]
        assert sid not in [d["id"] for d in admin.get(f"{API}/admin/simulados").json()]
        assert requests.get(f"{API}/simulados/{sid}").status_code == 404
