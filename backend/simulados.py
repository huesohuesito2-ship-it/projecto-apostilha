import csv
import io
import uuid
from datetime import datetime, timezone, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File
from fastapi.responses import Response as FastResponse
from pydantic import BaseModel, Field

import jwt

LETTERS = "ABCDE"


class SimuladoIn(BaseModel):
    title: str
    description: str = ""
    organization: str = ""
    banca: str = ""
    role_target: str = ""
    price: float = Field(ge=0, default=0)
    duration_minutes: int = Field(ge=0, default=0)
    is_published: bool = True
    is_featured: bool = False
    is_demo: bool = False


class QuestionIn(BaseModel):
    discipline: str
    statement: str
    options: List[str] = Field(min_length=2, max_length=5)
    correct: int = Field(ge=0, le=4)
    explanation: str = ""


class AnswersIn(BaseModel):
    answers: dict = {}
    marked: List[str] = []


def build_router(db, get_current_user, require_admin, now_iso, jwt_secret_fn):
    router = APIRouter()

    async def optional_user(request: Request) -> Optional[dict]:
        token = request.cookies.get("access_token")
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
        if not token:
            return None
        try:
            payload = jwt.decode(token, jwt_secret_fn(), algorithms=["HS256"])
            return await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        except Exception:
            return None

    async def has_access(user: Optional[dict], sim: dict) -> bool:
        if not user:
            return False
        if user.get("role") == "admin" or float(sim.get("price", 0)) == 0:
            return True
        return bool(await db.orders.find_one({"user_id": user["id"], "simulado_id": sim["id"], "status": "approved"}))

    async def decorate(sim: dict) -> dict:
        qs = await db.sim_questions.find({"simulado_id": sim["id"]}, {"_id": 0, "discipline": 1}).to_list(2000)
        counts = {}
        for q in qs:
            counts[q["discipline"]] = counts.get(q["discipline"], 0) + 1
        sim["question_count"] = len(qs)
        sim["disciplines"] = [{"name": k, "count": v} for k, v in counts.items()]
        sim["attempts_count"] = await db.sim_attempts.count_documents({"simulado_id": sim["id"], "status": "finished"})
        return sim

    def public_question(q: dict) -> dict:
        return {"id": q["id"], "discipline": q["discipline"], "statement": q["statement"], "options": q["options"], "order": q["order"]}

    def seconds_left(att: dict, sim: dict) -> Optional[int]:
        if not sim.get("duration_minutes"):
            return None
        started = datetime.fromisoformat(att["started_at"])
        end = started + timedelta(minutes=sim["duration_minutes"])
        return max(0, int((end - datetime.now(timezone.utc)).total_seconds()))

    async def grade(att: dict) -> dict:
        qs = await db.sim_questions.find({"simulado_id": att["simulado_id"]}, {"_id": 0}).sort("order", 1).to_list(2000)
        by_disc = {}
        correct = wrong = blank = 0
        for q in qs:
            d = by_disc.setdefault(q["discipline"], {"discipline": q["discipline"], "total": 0, "correct": 0})
            d["total"] += 1
            ans = att["answers"].get(q["id"])
            if ans is None:
                blank += 1
            elif int(ans) == q["correct"]:
                correct += 1
                d["correct"] += 1
            else:
                wrong += 1
        total = len(qs)
        return {
            "total": total, "correct_count": correct, "wrong_count": wrong, "blank_count": blank,
            "score": round(100.0 * correct / total, 1) if total else 0.0,
            "by_discipline": list(by_disc.values()),
        }

    async def finish_attempt(att: dict) -> dict:
        if att["status"] == "finished":
            return att
        res = await grade(att)
        elapsed = int((datetime.now(timezone.utc) - datetime.fromisoformat(att["started_at"])).total_seconds())
        upd = {**res, "status": "finished", "finished_at": now_iso(), "duration_seconds": elapsed}
        await db.sim_attempts.update_one({"id": att["id"]}, {"$set": upd})
        att.update(upd)
        return att

    async def load_attempt(attempt_id: str, user: dict) -> tuple:
        att = await db.sim_attempts.find_one({"id": attempt_id}, {"_id": 0})
        if not att or (att["user_id"] != user["id"] and user.get("role") != "admin"):
            raise HTTPException(status_code=404, detail="Tentativa não encontrada")
        sim = await db.simulados.find_one({"id": att["simulado_id"]}, {"_id": 0})
        if att["status"] == "in_progress":
            left = seconds_left(att, sim)
            if left == 0:
                att = await finish_attempt(att)
        return att, sim

    # ── Public ────────────────────────────────────────────────────────────────
    @router.get("/simulados")
    async def list_simulados(request: Request, q: Optional[str] = None, organization: Optional[str] = None):
        query = {"is_published": True}
        if organization:
            query["organization"] = organization
        docs = await db.simulados.find(query, {"_id": 0}).sort([("is_featured", -1), ("created_at", -1)]).to_list(500)
        if q:
            ql = q.lower()
            docs = [d for d in docs if ql in f"{d['title']} {d.get('organization','')} {d.get('role_target','')} {d.get('banca','')}".lower()]
        user = await optional_user(request)
        out = []
        for d in docs:
            await decorate(d)
            d["has_access"] = await has_access(user, d)
            out.append(d)
        return out

    @router.get("/simulados/{sim_id}")
    async def get_simulado(sim_id: str, request: Request):
        sim = await db.simulados.find_one({"id": sim_id, "is_published": True}, {"_id": 0})
        if not sim:
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        await decorate(sim)
        user = await optional_user(request)
        sim["has_access"] = await has_access(user, sim)
        sim["my_attempts"] = []
        if user:
            sim["my_attempts"] = await db.sim_attempts.find(
                {"simulado_id": sim_id, "user_id": user["id"]},
                {"_id": 0, "id": 1, "status": 1, "score": 1, "started_at": 1, "finished_at": 1, "correct_count": 1, "total": 1},
            ).sort("started_at", -1).to_list(50)
        return sim

    @router.get("/simulados/{sim_id}/ranking")
    async def ranking(sim_id: str, request: Request):
        atts = await db.sim_attempts.find({"simulado_id": sim_id, "status": "finished"}, {"_id": 0}).to_list(5000)
        best = {}
        for a in atts:
            cur = best.get(a["user_id"])
            key = (-a["score"], a.get("duration_seconds", 0))
            if cur is None or key < cur[0]:
                best[a["user_id"]] = (key, a)
        ordered = sorted(best.values(), key=lambda x: x[0])
        users = {u["id"]: u for u in await db.users.find({"id": {"$in": list(best.keys())}}, {"_id": 0, "id": 1, "name": 1}).to_list(5000)}

        def short(uid):
            parts = users.get(uid, {}).get("name", "Aluno").split()
            return f"{parts[0]} {parts[-1][0]}." if len(parts) > 1 else parts[0]

        me = await optional_user(request)
        rows, my_pos = [], None
        for i, (_, a) in enumerate(ordered, 1):
            if me and a["user_id"] == me["id"]:
                my_pos = i
            if i <= 20:
                rows.append({"position": i, "name": short(a["user_id"]), "score": a["score"], "duration_seconds": a.get("duration_seconds", 0), "is_me": bool(me and a["user_id"] == me["id"])})
        return {"total_participants": len(ordered), "top": rows, "my_position": my_pos}

    # ── Student ───────────────────────────────────────────────────────────────
    @router.post("/simulados/{sim_id}/start")
    async def start(sim_id: str, user: dict = Depends(get_current_user)):
        sim = await db.simulados.find_one({"id": sim_id, "is_published": True}, {"_id": 0})
        if not sim:
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        if not await has_access(user, sim):
            raise HTTPException(status_code=403, detail="Adquira este simulado para realizar a prova")
        if await db.sim_questions.count_documents({"simulado_id": sim_id}) == 0:
            raise HTTPException(status_code=400, detail="Este simulado ainda não possui questões")
        open_att = await db.sim_attempts.find_one({"simulado_id": sim_id, "user_id": user["id"], "status": "in_progress"}, {"_id": 0})
        if open_att and seconds_left(open_att, sim) != 0:
            return {"attempt_id": open_att["id"]}
        if open_att:
            await finish_attempt(open_att)
        att = {
            "id": str(uuid.uuid4()), "simulado_id": sim_id, "user_id": user["id"], "status": "in_progress",
            "answers": {}, "marked": [], "started_at": now_iso(), "finished_at": None,
        }
        await db.sim_attempts.insert_one(att.copy())
        return {"attempt_id": att["id"]}

    @router.get("/attempts/{attempt_id}")
    async def get_attempt(attempt_id: str, user: dict = Depends(get_current_user)):
        att, sim = await load_attempt(attempt_id, user)
        qs = await db.sim_questions.find({"simulado_id": att["simulado_id"]}, {"_id": 0}).sort("order", 1).to_list(2000)
        base = {"id": att["id"], "status": att["status"], "answers": att["answers"], "marked": att.get("marked", []),
                "simulado": {"id": sim["id"], "title": sim["title"], "duration_minutes": sim.get("duration_minutes", 0), "organization": sim.get("organization", "")},
                "started_at": att["started_at"]}
        if att["status"] == "in_progress":
            base["seconds_left"] = seconds_left(att, sim)
            base["questions"] = [public_question(q) for q in qs]
            return base
        base.update({k: att[k] for k in ("score", "total", "correct_count", "wrong_count", "blank_count", "by_discipline", "duration_seconds", "finished_at")})
        base["questions"] = [{**public_question(q), "correct": q["correct"], "explanation": q.get("explanation", "")} for q in qs]
        return base

    @router.put("/attempts/{attempt_id}/answers")
    async def save_answers(attempt_id: str, payload: AnswersIn, user: dict = Depends(get_current_user)):
        att, sim = await load_attempt(attempt_id, user)
        if att["status"] != "in_progress":
            return {"status": "finished"}
        valid = {q["id"] for q in await db.sim_questions.find({"simulado_id": att["simulado_id"]}, {"_id": 0, "id": 1}).to_list(2000)}
        clean = {k: int(v) for k, v in payload.answers.items() if k in valid and v is not None and 0 <= int(v) <= 4}
        await db.sim_attempts.update_one({"id": attempt_id}, {"$set": {"answers": clean, "marked": [m for m in payload.marked if m in valid]}})
        return {"status": "in_progress", "seconds_left": seconds_left(att, sim)}

    @router.post("/attempts/{attempt_id}/finish")
    async def finish(attempt_id: str, payload: Optional[AnswersIn] = None, user: dict = Depends(get_current_user)):
        att, _ = await load_attempt(attempt_id, user)
        if att["status"] == "in_progress":
            if payload is not None and payload.answers:
                valid = {q["id"] for q in await db.sim_questions.find({"simulado_id": att["simulado_id"]}, {"_id": 0, "id": 1}).to_list(2000)}
                att["answers"] = {k: int(v) for k, v in payload.answers.items() if k in valid and v is not None and 0 <= int(v) <= 4}
                await db.sim_attempts.update_one({"id": attempt_id}, {"$set": {"answers": att["answers"]}})
            att = await finish_attempt(att)
        return {"ok": True, "attempt_id": att["id"]}

    @router.get("/me/attempts")
    async def my_attempts(user: dict = Depends(get_current_user)):
        atts = await db.sim_attempts.find({"user_id": user["id"]}, {"_id": 0, "answers": 0}).sort("started_at", -1).to_list(500)
        sims = {s["id"]: s for s in await db.simulados.find({"id": {"$in": list({a["simulado_id"] for a in atts})}}, {"_id": 0}).to_list(500)}
        for a in atts:
            s = sims.get(a["simulado_id"], {})
            a["simulado_title"] = s.get("title", "Simulado removido")
            a["organization"] = s.get("organization", "")
        return atts

    # ── Admin ─────────────────────────────────────────────────────────────────
    @router.get("/admin/simulados")
    async def admin_list(_: dict = Depends(require_admin)):
        docs = await db.simulados.find({"deleted": {"$ne": True}}, {"_id": 0}).sort("created_at", -1).to_list(1000)
        return [await decorate(d) for d in docs]

    @router.post("/admin/simulados")
    async def admin_create(payload: SimuladoIn, _: dict = Depends(require_admin)):
        doc = {"id": str(uuid.uuid4()), **payload.model_dump(), "created_at": now_iso()}
        await db.simulados.insert_one(doc.copy())
        return doc

    @router.put("/admin/simulados/{sim_id}")
    async def admin_update(sim_id: str, payload: SimuladoIn, _: dict = Depends(require_admin)):
        res = await db.simulados.update_one({"id": sim_id}, {"$set": payload.model_dump()})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        return await db.simulados.find_one({"id": sim_id}, {"_id": 0})

    @router.delete("/admin/simulados/{sim_id}")
    async def admin_delete(sim_id: str, _: dict = Depends(require_admin)):
        res = await db.simulados.update_one({"id": sim_id}, {"$set": {"deleted": True, "is_published": False}})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        return {"ok": True}

    @router.get("/admin/simulados/{sim_id}/questions")
    async def admin_questions(sim_id: str, _: dict = Depends(require_admin)):
        return await db.sim_questions.find({"simulado_id": sim_id}, {"_id": 0}).sort("order", 1).to_list(5000)

    async def next_order(sim_id: str) -> int:
        last = await db.sim_questions.find({"simulado_id": sim_id}, {"_id": 0, "order": 1}).sort("order", -1).limit(1).to_list(1)
        return (last[0]["order"] + 1) if last else 1

    def validate_q(p: QuestionIn):
        if p.correct >= len(p.options):
            raise HTTPException(status_code=400, detail="Gabarito fora das alternativas")
        if not p.statement.strip() or any(not o.strip() for o in p.options):
            raise HTTPException(status_code=400, detail="Enunciado e alternativas não podem ficar vazios")

    @router.post("/admin/simulados/{sim_id}/questions")
    async def admin_add_question(sim_id: str, payload: QuestionIn, _: dict = Depends(require_admin)):
        if not await db.simulados.find_one({"id": sim_id}):
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        validate_q(payload)
        doc = {"id": str(uuid.uuid4()), "simulado_id": sim_id, "order": await next_order(sim_id), **payload.model_dump()}
        await db.sim_questions.insert_one(doc.copy())
        return doc

    @router.put("/admin/questions/{q_id}")
    async def admin_update_question(q_id: str, payload: QuestionIn, _: dict = Depends(require_admin)):
        validate_q(payload)
        res = await db.sim_questions.update_one({"id": q_id}, {"$set": payload.model_dump()})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Questão não encontrada")
        return {"ok": True}

    @router.delete("/admin/questions/{q_id}")
    async def admin_delete_question(q_id: str, _: dict = Depends(require_admin)):
        await db.sim_questions.delete_one({"id": q_id})
        return {"ok": True}

    @router.get("/admin/simulados-template.csv")
    async def template_csv(_: dict = Depends(require_admin)):
        content = "disciplina;enunciado;alternativa_a;alternativa_b;alternativa_c;alternativa_d;alternativa_e;gabarito;comentario\n"
        content += "Língua Portuguesa;Assinale a alternativa correta quanto à concordância.;Opção A;Opção B;Opção C;Opção D;Opção E;C;Explicação do gabarito.\n"
        return FastResponse("\ufeff" + content, media_type="text/csv; charset=utf-8", headers={"Content-Disposition": "attachment; filename=modelo_simulado.csv"})

    @router.post("/admin/simulados/{sim_id}/import")
    async def import_csv(sim_id: str, file: UploadFile = File(...), _: dict = Depends(require_admin)):
        if not await db.simulados.find_one({"id": sim_id}):
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        raw = (await file.read()).decode("utf-8-sig", errors="replace")
        delim = ";" if raw.split("\n", 1)[0].count(";") >= raw.split("\n", 1)[0].count(",") else ","
        reader = csv.DictReader(io.StringIO(raw), delimiter=delim)
        reader.fieldnames = [(h or "").strip().lower() for h in (reader.fieldnames or [])]
        order = await next_order(sim_id)
        docs, errors = [], []
        for i, row in enumerate(reader, start=2):
            opts = [(row.get(f"alternativa_{l.lower()}") or "").strip() for l in LETTERS]
            opts = [o for o in opts if o]
            gab = (row.get("gabarito") or "").strip().upper()[:1]
            stmt = (row.get("enunciado") or "").strip()
            disc = (row.get("disciplina") or "").strip()
            if not stmt or not disc or len(opts) < 2 or gab not in LETTERS[:len(opts)]:
                errors.append(f"Linha {i}: dados incompletos ou gabarito inválido")
                continue
            docs.append({"id": str(uuid.uuid4()), "simulado_id": sim_id, "order": order, "discipline": disc, "statement": stmt,
                         "options": opts, "correct": LETTERS.index(gab), "explanation": (row.get("comentario") or "").strip()})
            order += 1
        if docs:
            await db.sim_questions.insert_many(docs)
        return {"imported": len(docs), "errors": errors[:20], "error_count": len(errors)}

    return router
