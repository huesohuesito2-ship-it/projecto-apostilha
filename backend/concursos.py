import hashlib
import logging
import uuid
from collections import Counter
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from catalog_utils import slugify
from storage import APP_NAME, get_object, put_object

logger = logging.getLogger(__name__)
INFO_FIELDS = ("banca", "edital_status", "prova_date", "education_level")
EDITAL_MAX_BYTES = 25 * 1024 * 1024

BANNER_EXTS = {"jpg", "jpeg", "png", "webp"}
BANNER_MAX_BYTES = 6 * 1024 * 1024


class ConcursoIn(BaseModel):
    name: str
    description: str = ""
    banca: str = ""
    short_name: Optional[str] = None
    edital_status: str = ""
    prova_date: str = ""
    education_level: str = ""
    is_published: bool = True


def public_edital(e: dict) -> dict:
    return {"id": e["id"], "name": e.get("name") or e.get("filename") or "Edital",
            "filename": e.get("filename"), "size": e.get("size")}


async def ensure_concurso(db, name: str, now_iso, slug: str = "", **info) -> dict:
    doc = await db.concursos.find_one({"name": name}, {"_id": 0})
    if doc:
        return doc
    doc = {"id": str(uuid.uuid4()), "name": name, "slug": slug or slugify(name), "description": "",
           "banner_url": None, "is_published": True, "created_at": now_iso(), "editais": []}
    for f in INFO_FIELDS:
        doc[f] = (info.get(f) or "").strip()
    await db.concursos.insert_one(doc.copy())
    doc.pop("_id", None)
    return doc


async def _sha(path: str):
    try:
        data, _ = await run_in_threadpool(get_object, path)
        return hashlib.sha256(data).hexdigest()
    except Exception as e:
        logger.warning("sha256 failed for %s: %s", path, e)
        return None


async def migrate_catalog(db, now_iso):
    """Idempotent: copies per-apostila concurso info and editais to the concurso (apostilas are never altered/removed)."""
    by_org = {}
    async for a in db.apostilas.find({}, {"_id": 0}):
        if a.get("organization"):
            by_org.setdefault(a["organization"], []).append(a)
    for org, items in by_org.items():
        todo = [a for a in items if "info_custom" not in a]
        legacy = [a for a in items if a.get("edital_path") and not a.get("edital_sha256")]
        has_info = any(a.get(f) for a in items for f in INFO_FIELDS)
        doc = await db.concursos.find_one({"name": org}, {"_id": 0})
        if not doc and not has_info and not legacy:
            continue
        if not doc:
            slug = next((a.get("org_slug") for a in items if a.get("org_slug")), "") or slugify(org)
            doc = await ensure_concurso(db, org, now_iso, slug)
        if todo:
            vals = {}
            for f in INFO_FIELDS:
                cur = (doc.get(f) or "").strip()
                if not cur:
                    c = Counter((a.get(f) or "").strip() for a in items if (a.get(f) or "").strip())
                    cur = c.most_common(1)[0][0] if c else ""
                vals[f] = cur
            await db.concursos.update_one({"id": doc["id"]}, {"$set": vals})
            for a in todo:
                custom = any((a.get(f) or "").strip() and (a.get(f) or "").strip() != vals[f] for f in INFO_FIELDS)
                await db.apostilas.update_one({"id": a["id"]}, {"$set": {"info_custom": custom}})
        editais = list((await db.concursos.find_one({"id": doc["id"]}, {"_id": 0}) or {}).get("editais") or [])
        for a in legacy:
            sha = await _sha(a["edital_path"])
            dup = next((e for e in editais if e.get("path") == a["edital_path"]
                        or (sha and e.get("sha256") == sha)
                        or (not sha and not e.get("sha256") and e.get("filename") == a.get("edital_filename")
                            and e.get("size") == a.get("edital_size"))), None)
            if not dup:
                fn = a.get("edital_filename") or "edital.pdf"
                editais.append({"id": str(uuid.uuid4()), "name": fn[:-4] if fn.lower().endswith(".pdf") else fn,
                                "path": a["edital_path"], "filename": fn, "size": a.get("edital_size"),
                                "sha256": sha, "source_apostila_id": a["id"]})
            await db.apostilas.update_one({"id": a["id"]}, {"$set": {"edital_sha256": sha or ""}})
        await db.concursos.update_one({"id": doc["id"]}, {"$set": {"editais": editais}})


async def concurso_editais_for(db, apostila: dict) -> list:
    """Public list for an apostila page: the concurso's editais plus its own legacy edital when it differs."""
    out, shas, paths = [], set(), set()
    doc = await db.concursos.find_one({"name": apostila.get("organization")}, {"_id": 0})
    if doc:
        for e in doc.get("editais") or []:
            item = public_edital(e)
            item["url"] = f"/concursos/{doc['slug']}/editais/{e['id']}"
            out.append(item)
            paths.add(e.get("path"))
            if e.get("sha256"):
                shas.add(e["sha256"])
    if apostila.get("edital_path") and apostila["edital_path"] not in paths \
            and not (apostila.get("edital_sha256") and apostila["edital_sha256"] in shas):
        fn = apostila.get("edital_filename") or "edital.pdf"
        out.append({"id": "own", "name": fn[:-4] if fn.lower().endswith(".pdf") else fn, "filename": fn,
                    "size": apostila.get("edital_size"), "url": f"/apostilas/{apostila['id']}/edital"})
    return out


def build_router(db, require_admin, now_iso, cover_dir: Path):
    router = APIRouter()

    async def apostila_stats(published_only: bool):
        match = {"is_published": True} if published_only else {}
        stats = {}
        async for row in db.apostilas.aggregate([
            {"$match": match},
            {"$group": {"_id": "$organization", "count": {"$sum": 1}, "min_price": {"$min": "$price"}, "slug": {"$first": "$org_slug"}}},
        ]):
            if row["_id"]:
                stats[row["_id"]] = row
        return stats

    async def sample_covers():
        out = {}
        async for a in db.apostilas.find({"is_published": True}, {"_id": 0, "organization": 1, "role_target": 1, "title": 1, "cover_url": 1}).sort("created_at", -1):
            lst = out.setdefault(a.get("organization"), [])
            if len(lst) < 3:
                lst.append({"organization": a.get("organization"), "role_target": a.get("role_target", ""), "title": a.get("title", ""), "cover_url": a.get("cover_url")})
        return out

    def shape(doc, stat, samples=None):
        stat = stat or {}
        slug = doc.get("slug") or slugify(doc["name"])
        return {
            "id": doc.get("id") or f"virtual:{slug}", "name": doc["name"], "slug": slug, "is_virtual": not doc.get("id"),
            "description": doc.get("description", ""),
            **{f: doc.get(f, "") or "" for f in INFO_FIELDS},
            "editais": [public_edital(e) for e in doc.get("editais") or []],
            "banner_url": doc.get("banner_url"), "is_published": doc.get("is_published", True),
            "apostila_count": stat.get("count", 0), "min_price": stat.get("min_price"),
            "short_name": doc.get("short_name", "") or "",
            "samples": [{**x, "org_short_name": doc.get("short_name", "") or ""} for x in samples or []],
        }

    async def merged(published_only: bool):
        stats = await apostila_stats(published_only)
        covers = await sample_covers()
        docs = await db.concursos.find({}, {"_id": 0}).sort("created_at", 1).to_list(500)
        out, seen = [], set()
        for d in docs:
            seen.add(d["name"])
            out.append(shape(d, stats.get(d["name"]), covers.get(d["name"])))
        for name, stat in stats.items():
            if name not in seen:
                out.append(shape({"name": name, "slug": stat.get("slug") or slugify(name), "is_published": True}, stat, covers.get(name)))
        return out

    @router.get("/concursos")
    async def list_concursos():
        return [c for c in await merged(True) if c["is_published"] and c["apostila_count"] > 0]

    @router.get("/concursos/{slug}")
    async def get_concurso(slug: str):
        for c in await merged(True):
            if c["slug"] == slug and c["is_published"] and c["apostila_count"] > 0:
                return c
        raise HTTPException(status_code=404, detail="Concurso não encontrado")

    @router.get("/admin/concursos")
    async def admin_list(_: dict = Depends(require_admin)):
        return await merged(False)

    async def _unique_slug(name: str, exclude_id: str | None = None) -> str:
        base, n, cand = slugify(name), 2, slugify(name)
        while True:
            q = {"slug": cand}
            if exclude_id:
                q["id"] = {"$ne": exclude_id}
            if not await db.concursos.find_one(q, {"_id": 1}):
                return cand
            cand = f"{base}-{n}"
            n += 1

    @router.post("/admin/concursos")
    async def admin_create(payload: ConcursoIn, _: dict = Depends(require_admin)):
        name = " ".join(payload.name.split())
        if len(name) < 2:
            raise HTTPException(status_code=400, detail="Informe o nome do concurso")
        if await db.concursos.find_one({"name": name}, {"_id": 1}):
            raise HTTPException(status_code=400, detail="Já existe um concurso com esse nome")
        doc = {"id": str(uuid.uuid4()), "name": name, "slug": await _unique_slug(name),
               "description": payload.description.strip(), "short_name": " ".join((payload.short_name or "").split()),
               **{f: getattr(payload, f).strip() for f in INFO_FIELDS},
               "banner_url": None, "is_published": payload.is_published, "created_at": now_iso(), "editais": []}
        await db.concursos.insert_one(doc.copy())
        doc.pop("_id", None)
        return shape(doc, None)

    async def _ensure_doc(concurso_id: str, name_hint: str | None = None):
        """Virtual (apostila-derived) concursos have no doc yet: id is 'virtual:<slug>'."""
        doc = await db.concursos.find_one({"id": concurso_id}, {"_id": 0})
        if doc:
            return doc
        if concurso_id.startswith("virtual:"):
            slug = concurso_id[len("virtual:"):]
            stats = await apostila_stats(False)
            for org, stat in stats.items():
                if (stat.get("slug") or slugify(org)) == slug:
                    existing = await db.concursos.find_one({"name": org}, {"_id": 0})
                    if existing:
                        return existing
                    doc = {"id": str(uuid.uuid4()), "name": org, "slug": slug, "description": "",
                           **{f: "" for f in INFO_FIELDS},
                           "banner_url": None, "is_published": True, "created_at": now_iso(), "editais": []}
                    await db.concursos.insert_one(doc.copy())
                    doc.pop("_id", None)
                    return doc
        raise HTTPException(status_code=404, detail="Concurso não encontrado")

    def _remove_banner_file(url: str | None):
        if url and url.startswith("/api/files/cover/concurso-"):
            (cover_dir / url.rsplit("/", 1)[-1]).unlink(missing_ok=True)

    @router.put("/admin/concursos/{concurso_id}")
    async def admin_update(concurso_id: str, payload: ConcursoIn, _: dict = Depends(require_admin)):
        doc = await _ensure_doc(concurso_id)
        name = doc["name"] if concurso_id.startswith("virtual:") else " ".join(payload.name.split())
        if len(name) < 2:
            raise HTTPException(status_code=400, detail="Informe o nome do concurso")
        if name != doc["name"]:
            if await db.concursos.find_one({"name": name, "id": {"$ne": doc["id"]}}, {"_id": 1}):
                raise HTTPException(status_code=400, detail="Já existe um concurso com esse nome")
            await db.apostilas.update_many({"organization": doc["name"]}, {"$set": {"organization": name}})
        info = {f: getattr(payload, f).strip() for f in INFO_FIELDS}
        await db.concursos.update_one({"id": doc["id"]}, {"$set": {
            "name": name, "description": payload.description.strip(), **info,
            "is_published": payload.is_published}})
        if payload.short_name is not None:
            await db.concursos.update_one({"id": doc["id"]}, {"$set": {"short_name": " ".join(payload.short_name.split())}})
        await db.apostilas.update_many({"organization": name, "info_custom": {"$ne": True}}, {"$set": info})
        fresh = await db.concursos.find_one({"id": doc["id"]}, {"_id": 0})
        stats = await apostila_stats(False)
        return shape(fresh, stats.get(name))

    @router.post("/admin/concursos/{concurso_id}/editais")
    async def admin_add_edital(concurso_id: str, file: UploadFile = File(...), name: str = Form(""),
                               _: dict = Depends(require_admin)):
        fn = file.filename or ""
        if not fn.lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail="O edital deve ser um arquivo PDF")
        data = await file.read()
        if not data.startswith(b"%PDF"):
            raise HTTPException(status_code=400, detail="Arquivo inválido: não é um PDF")
        if len(data) > EDITAL_MAX_BYTES:
            raise HTTPException(status_code=413, detail="Edital muito grande (máximo 25 MB)")
        doc = await _ensure_doc(concurso_id)
        eid = str(uuid.uuid4())
        try:
            result = await run_in_threadpool(put_object, f"{APP_NAME}/editais/concurso-{doc['id']}/{eid}.pdf", data, "application/pdf")
        except Exception as e:
            logger.warning("Edital upload failed: %s", e)
            raise HTTPException(status_code=502, detail="Não foi possível salvar o edital agora. Tente novamente.")
        entry = {"id": eid, "name": " ".join(name.split())[:120] or fn[:-4], "path": result["path"], "filename": fn,
                 "size": result.get("size", len(data)), "sha256": hashlib.sha256(data).hexdigest()}
        await db.concursos.update_one({"id": doc["id"]}, {"$push": {"editais": entry}})
        return {"ok": True, "concurso_id": doc["id"], "edital": public_edital(entry)}

    @router.put("/admin/concursos/{concurso_id}/editais/{edital_id}")
    async def admin_rename_edital(concurso_id: str, edital_id: str, payload: dict, _: dict = Depends(require_admin)):
        name = " ".join(str(payload.get("name", "")).split())[:120]
        if not name:
            raise HTTPException(status_code=400, detail="Informe o nome do edital")
        res = await db.concursos.update_one({"id": concurso_id, "editais.id": edital_id}, {"$set": {"editais.$.name": name}})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Edital não encontrado")
        return {"ok": True}

    @router.delete("/admin/concursos/{concurso_id}/editais/{edital_id}")
    async def admin_delete_edital(concurso_id: str, edital_id: str, _: dict = Depends(require_admin)):
        res = await db.concursos.update_one({"id": concurso_id}, {"$pull": {"editais": {"id": edital_id}}})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Concurso não encontrado")
        return {"ok": True}

    @router.get("/concursos/{slug}/editais/{edital_id}")
    async def download_edital(slug: str, edital_id: str):
        doc = await db.concursos.find_one({"slug": slug, "is_published": {"$ne": False}}, {"_id": 0})
        e = next((x for x in (doc or {}).get("editais") or [] if x["id"] == edital_id), None)
        if not e:
            raise HTTPException(status_code=404, detail="Edital não disponível")
        try:
            data, _ct = await run_in_threadpool(get_object, e["path"])
        except Exception as ex:
            logger.warning("Edital download failed: %s", ex)
            raise HTTPException(status_code=502, detail="Não foi possível carregar o edital agora.")
        fname = quote(e.get("filename") or "edital.pdf")
        return Response(content=data, media_type="application/pdf",
                        headers={"Content-Disposition": f"inline; filename=edital.pdf; filename*=UTF-8''{fname}"})

    @router.post("/admin/concursos/{concurso_id}/upload-banner")
    async def admin_upload_banner(concurso_id: str, file: UploadFile = File(...), _: dict = Depends(require_admin)):
        ext = file.filename.split(".")[-1].lower() if file.filename and "." in file.filename else ""
        if ext not in BANNER_EXTS:
            raise HTTPException(status_code=400, detail="Imagem deve ser JPG, PNG ou WEBP")
        data = await file.read()
        if len(data) > BANNER_MAX_BYTES:
            raise HTTPException(status_code=400, detail="Imagem muito grande (máx. 6 MB)")
        doc = await _ensure_doc(concurso_id)
        _remove_banner_file(doc.get("banner_url"))
        filename = f"concurso-{doc['id']}-{uuid.uuid4().hex[:6]}.{ext}"
        (cover_dir / filename).write_bytes(data)
        url = f"/api/files/cover/{filename}"
        await db.concursos.update_one({"id": doc["id"]}, {"$set": {"banner_url": url}})
        return {"ok": True, "id": doc["id"], "banner_url": url}

    @router.delete("/admin/concursos/{concurso_id}/banner")
    async def admin_delete_banner(concurso_id: str, _: dict = Depends(require_admin)):
        doc = await db.concursos.find_one({"id": concurso_id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Concurso não encontrado")
        _remove_banner_file(doc.get("banner_url"))
        await db.concursos.update_one({"id": concurso_id}, {"$set": {"banner_url": None}})
        return {"ok": True}

    @router.delete("/admin/concursos/{concurso_id}")
    async def admin_delete(concurso_id: str, _: dict = Depends(require_admin)):
        doc = await db.concursos.find_one({"id": concurso_id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Concurso não encontrado")
        _remove_banner_file(doc.get("banner_url"))
        await db.concursos.delete_one({"id": concurso_id})
        return {"ok": True}

    return router
