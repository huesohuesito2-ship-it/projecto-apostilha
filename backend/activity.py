import re
import uuid
from datetime import datetime, timezone

import httpx
from fastapi import Request

_GEO_CACHE: dict = {}
_SEEN_SESSIONS: dict = {}
_UF = {
    "Acre": "AC", "Alagoas": "AL", "Amapá": "AP", "Amazonas": "AM", "Bahia": "BA", "Ceará": "CE",
    "Federal District": "DF", "Distrito Federal": "DF", "Espírito Santo": "ES", "Goiás": "GO", "Maranhão": "MA",
    "Mato Grosso": "MT", "Mato Grosso do Sul": "MS", "Minas Gerais": "MG", "Pará": "PA", "Paraíba": "PB",
    "Paraná": "PR", "Pernambuco": "PE", "Piauí": "PI", "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN",
    "Rio Grande do Sul": "RS", "Rondônia": "RO", "Roraima": "RR", "Santa Catarina": "SC", "São Paulo": "SP",
    "Sergipe": "SE", "Tocantins": "TO",
}


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    ip = fwd.split(",")[0].strip() if fwd else ""
    return ip or (request.client.host if request.client else "")


def device_of(request: Request) -> str:
    ua = request.headers.get("user-agent", "").lower()
    if re.search(r"ipad|tablet", ua):
        return "tablet"
    if re.search(r"mobi|android|iphone|ipod", ua):
        return "mobile"
    return "desktop"


async def geolocate(ip: str) -> dict:
    if not ip or re.match(r"^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|localhost)", ip):
        return {}
    if ip in _GEO_CACHE:
        return _GEO_CACHE[ip]
    geo = {}
    try:
        async with httpx.AsyncClient(timeout=2.5) as c:
            r = await c.get(f"https://ipwho.is/{ip}", params={"fields": "success,city,region,country_code"})
        d = r.json()
        if d.get("success"):
            geo = {"city": d.get("city") or "", "region": d.get("region") or "", "country": d.get("country_code") or ""}
    except Exception:
        geo = {}
    if len(_GEO_CACHE) > 5000:
        _GEO_CACHE.clear()
    _GEO_CACHE[ip] = geo
    return geo


def place_label(geo: dict) -> str:
    if not geo:
        return "local não identificado"
    region = geo.get("region", "")
    if geo.get("country") == "BR" and region:
        return f"{geo.get('city') or region} ({_UF.get(region, region)})" if geo.get("city") and geo["city"] != region else region
    return ", ".join(x for x in (geo.get("city"), geo.get("region"), geo.get("country")) if x) or "local não identificado"


async def log_event(db, request: Request, type_: str, text: str, meta: dict | None = None, with_place: bool = True) -> None:
    try:
        geo = await geolocate(client_ip(request)) if request is not None else {}
        device = device_of(request) if request is not None else ""
        place = place_label(geo) if with_place else ""
        await db.activity_events.insert_one({
            "id": str(uuid.uuid4()), "type": type_, "text": text, "device": device, "place": place,
            "meta": meta or {}, "created_at": datetime.now(timezone.utc).isoformat(),
        })
    except Exception:
        pass


def first_name(name: str) -> str:
    return (name or "").split(" ")[0] or "Alguém"


def new_session(sid: str) -> bool:
    now = datetime.now(timezone.utc).timestamp()
    if len(_SEEN_SESSIONS) > 20000:
        _SEEN_SESSIONS.clear()
    if sid in _SEEN_SESSIONS and now - _SEEN_SESSIONS[sid] < 1800:
        return False
    _SEEN_SESSIONS[sid] = now
    return True
