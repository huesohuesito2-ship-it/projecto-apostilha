import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from catalog_utils import slugify

BANNER_EXTS = {"jpg", "jpeg", "png", "webp"}
BANNER_MAX_BYTES = 6 * 1024 * 1024


class ConcursoIn(BaseModel):
    name: str
    description: str = ""
    banca: str = ""
    is_published: bool = True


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
            "description": doc.get("description", ""), "banca": doc.get("banca", ""),
            "banner_url": doc.get("banner_url"), "is_published": doc.get("is_published", True),
            "apostila_count": stat.get("count", 0), "min_price": stat.get("min_price"),
            "samples": samples or [],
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
               "description": payload.description.strip(), "banca": payload.banca.strip(),
               "banner_url": None, "is_published": payload.is_published, "created_at": now_iso()}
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
                    doc = {"id": str(uuid.uuid4()), "name": org, "slug": slug, "description": "", "banca": "",
                           "banner_url": None, "is_published": True, "created_at": now_iso()}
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
        await db.concursos.update_one({"id": doc["id"]}, {"$set": {
            "name": name, "description": payload.description.strip(), "banca": payload.banca.strip(),
            "is_published": payload.is_published}})
        fresh = await db.concursos.find_one({"id": doc["id"]}, {"_id": 0})
        stats = await apostila_stats(False)
        return shape(fresh, stats.get(name))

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
