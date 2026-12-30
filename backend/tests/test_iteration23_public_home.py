# Public home endpoints: /api/public/home-stats and /api/public/reviews (real reviews only, seed excluded)
import os
from datetime import datetime, timezone
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
MONGO_URL = os.environ.get("TEST_MONGO_URL")
DB = "concursoaprova"
IDS = ["t-real-1", "t-real-3star", "t-real-short"]


@pytest.fixture(scope="module")
def coll():
    c = MongoClient(MONGO_URL)[DB]["reviews"]
    c.delete_many({"id": {"$in": IDS}})
    yield c
    c.delete_many({"id": {"$in": IDS}})


@pytest.fixture(scope="module")
def apostila():
    r = requests.get(f"{BASE_URL}/api/apostilas")
    assert r.status_code == 200 and r.json()
    return r.json()[0]


def _doc(i, rating, comment, apostila_id):
    now = datetime.now(timezone.utc).isoformat()
    return {"id": i, "apostila_id": apostila_id, "user_id": f"real-user-{i}", "user_name": "Ana Souza",
            "rating": rating, "comment": comment, "created_at": now, "updated_at": now}


class TestPublicHome:
    def test_stats_shape_and_counts(self, coll):
        s = requests.get(f"{BASE_URL}/api/public/home-stats").json()
        for k in ["apostilas", "concursos", "simulados", "questions", "rating_avg", "rating_count"]:
            assert k in s
        pub = requests.get(f"{BASE_URL}/api/apostilas").json()
        assert s["apostilas"] == len(pub)
        assert s["concursos"] == len({a["organization"] for a in pub})
        assert s["simulados"] == len(requests.get(f"{BASE_URL}/api/simulados").json())
        assert s["rating_count"] == 0 and s["rating_avg"] == 0

    def test_reviews_empty_with_only_seed(self, coll):
        assert coll.count_documents({"user_id": {"$regex": "^seed-"}}) > 0
        assert requests.get(f"{BASE_URL}/api/public/reviews").json() == []

    def test_one_real_review(self, coll, apostila):
        coll.insert_one(_doc("t-real-1", 5, "Material excelente, bem organizado e atualizado para o edital.", apostila["id"]))
        r = requests.get(f"{BASE_URL}/api/public/reviews").json()
        assert len(r) == 1
        assert r[0]["name"] == "Ana Souza" and r[0]["rating"] == 5
        assert r[0]["concurso"].startswith(apostila["organization"])
        assert "user_id" not in r[0] and "_id" not in r[0]
        s = requests.get(f"{BASE_URL}/api/public/home-stats").json()
        assert s["rating_count"] == 1 and s["rating_avg"] == 5.0

    def test_low_rating_and_short_comment_filtered(self, coll, apostila):
        coll.insert_one(_doc("t-real-3star", 3, "Bom material mas faltou aprofundar alguns temas.", apostila["id"]))
        coll.insert_one(_doc("t-real-short", 5, "Muito bom!", apostila["id"]))
        r = requests.get(f"{BASE_URL}/api/public/reviews").json()
        assert len(r) == 1 and r[0]["comment"].startswith("Material excelente")
        s = requests.get(f"{BASE_URL}/api/public/home-stats").json()
        assert s["rating_count"] == 3 and s["rating_avg"] == round(13 / 3, 1)

    def test_limit_param(self, coll):
        assert requests.get(f"{BASE_URL}/api/public/reviews?limit=0").status_code == 200
        assert requests.get(f"{BASE_URL}/api/public/reviews?limit=abc").status_code == 422

    def test_cleanup(self, coll):
        coll.delete_many({"id": {"$in": IDS}})
        assert requests.get(f"{BASE_URL}/api/public/reviews").json() == []
        assert requests.get(f"{BASE_URL}/api/public/home-stats").json()["rating_count"] == 0
