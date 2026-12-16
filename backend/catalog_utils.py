import re
import unicodedata

BADGES = {"", "lancamento", "mais_vendida", "edital_publicado"}


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    return text[:80] or "item"


async def unique_path(db, org_slug: str, role_slug: str, exclude_id: str | None = None) -> tuple[str, str]:
    """Return (org_slug, role_slug) unique across apostilas; appends -2, -3... to role_slug."""
    org_slug, base = slugify(org_slug), slugify(role_slug)
    candidate, n = base, 2
    while True:
        q = {"org_slug": org_slug, "role_slug": candidate}
        if exclude_id:
            q["id"] = {"$ne": exclude_id}
        if not await db.apostilas.find_one(q, {"_id": 1}):
            return org_slug, candidate
        candidate = f"{base}-{n}"
        n += 1


def sort_catalog(docs: list[dict]) -> list[dict]:
    """Pinned first (pin_order asc, 0 = last among pinned), then featured, then newest."""
    docs = sorted(docs, key=lambda d: d.get("created_at") or "", reverse=True)
    return sorted(docs, key=lambda d: (
        0 if d.get("is_pinned") else 1,
        (d.get("pin_order") or 9999) if d.get("is_pinned") else 0,
        0 if d.get("is_featured") else 1,
    ))
