"""
Generates a unique, professional cover image for each apostila using Gemini Nano Banana
(gemini-3.1-flash-image-preview) and uploads it via the existing admin API so the cover_url
gets persisted correctly.

Idempotent:
  --skip-existing  → only generates for apostilas that don't have a cover_url yet (default)
  --force          → regenerates everything (overwrites existing)
  --only ORG       → restricts to one organization (substring match)

Usage:
  python /app/scripts/generate_cover_images.py
  python /app/scripts/generate_cover_images.py --only PM-GO
  python /app/scripts/generate_cover_images.py --force
"""
import asyncio
import argparse
import base64
import os
import sys
import uuid
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from dotenv import load_dotenv  # noqa: E402
load_dotenv(Path(__file__).resolve().parents[1] / "backend" / ".env")

from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402
from emergentintegrations.llm.chat import LlmChat, UserMessage  # noqa: E402

ROOT_DIR = Path(__file__).resolve().parents[1] / "backend"
COVER_DIR = ROOT_DIR / "uploads" / "covers"
COVER_DIR.mkdir(parents=True, exist_ok=True)

MODEL_ID = "gemini-3.1-flash-image-preview"

# ── Visual archetypes per category ─────────────────────────────────────────
# We map organization → archetype (theme + style) so each category has visual
# coherence while individual apostilas still feel unique through the org acronym.

POLICE_ORGS = {
    "PM-GO", "PM-SP", "PM-MG", "PM-RJ", "PM-AL", "PMERJ", "PMDF",
    "PC-GO", "PC-SP", "PC-MG", "PC-RJ", "PC-BA", "PC-PR", "PCDF",
    "Polícia Federal", "PF", "PRF", "Polícia Penal SP",
}
FIRE_ORGS = {"CBM-GO", "Bombeiros RJ"}
FEDERAL_FINANCE = {
    "Receita Federal", "RFB", "Banco do Brasil", "Caixa Econômica Federal",
    "MF", "SEFAZ-DF", "SEFAZ-RS", "SEFAZ-BA", "SEFAZ-SC", "SEFAZ-TO", "SEFAZ-CE",
    "ISS Goiânia", "ISS Manaus", "ISS Porto Velho",
}
LEGAL_ORGS = {
    "TRT", "TRF", "TJ-GO", "TJ-SP", "TJ-SC", "TJ-CE", "MPU", "OAB",
    "Carreiras Jurídicas", "Magistratura e Ministérios Públicos dos Estados",
}
LEGISLATIVE_ORGS = {"Câmara dos Deputados", "Senado Federal", "ALE-RR"}
CONTROL_ORGS = {"TCU", "CGU", "TCE-GO", "TCE-BA", "AGU"}
SOCIAL_ORGS = {"INSS", "SEDES-DF"}
INFRA_ORGS = {"Petrobras", "Correios", "ANATEL"}


def archetype_for(org: str) -> dict:
    if org in POLICE_ORGS:
        return {
            "theme": "law enforcement, justice, badge, uniform silhouette",
            "elements": "police shield, scales of justice, brazilian flag motif, dark navy blue with gold accents",
            "mood": "authoritative, serious, inspiring",
        }
    if org in FIRE_ORGS:
        return {
            "theme": "firefighter rescue, bravery, heroism",
            "elements": "fire helmet, axe, brazilian flag, red and gold tones",
            "mood": "heroic, energetic",
        }
    if org in LEGAL_ORGS:
        return {
            "theme": "law, justice, court, magistrate",
            "elements": "scales of justice, gavel, law books, columns of a courthouse, deep wine red and gold",
            "mood": "noble, scholarly, dignified",
        }
    if org in LEGISLATIVE_ORGS:
        return {
            "theme": "legislative power, congress, democracy",
            "elements": "stylized National Congress dome, columns, brazilian flag, navy and gold",
            "mood": "institutional, formal",
        }
    if org in CONTROL_ORGS:
        return {
            "theme": "audit, fiscal control, government oversight",
            "elements": "magnifying glass, charts, scales, calculator, deep teal and gold",
            "mood": "analytical, professional",
        }
    if org in FEDERAL_FINANCE:
        return {
            "theme": "tax authority, finance, public revenue",
            "elements": "treasury building columns, coins, brazilian flag accents, deep green and gold",
            "mood": "trustworthy, official",
        }
    if org in SOCIAL_ORGS:
        return {
            "theme": "social security, citizen welfare",
            "elements": "stylized people silhouettes, hand holding shield, social safety net motif, blue and amber",
            "mood": "warm, protective",
        }
    if org in INFRA_ORGS:
        return {
            "theme": "infrastructure, public service, technology",
            "elements": "refinery silhouette / antenna / postal envelope (depending on org), industrial geometric shapes",
            "mood": "modern, robust",
        }
    # default
    return {
        "theme": "Brazilian public service, official examination",
        "elements": "stylized brazilian flag, official seal, government building silhouette, navy and gold",
        "mood": "professional, serious",
    }


def build_prompt(apostila: dict) -> str:
    org = apostila.get("organization", "Concurso Público")
    role = apostila.get("role_target", "")
    arc = archetype_for(org)
    return (
        f"Editorial book cover illustration for a Brazilian public exam study guide, vertical 3:4 aspect ratio. "
        f"Subject matter: {arc['theme']}. "
        f"Visual elements: {arc['elements']}. "
        f"Mood: {arc['mood']}. "
        f"Style: clean modern editorial design, flat illustration with subtle gradient, high contrast, "
        f"strong central composition, minimalist iconography, premium publishing aesthetic similar to "
        f"Penguin Random House or modern textbook covers. "
        f"DO NOT include any text, letters, numbers, words, or readable characters anywhere in the image. "
        f"DO NOT include any human faces or photorealistic people. "
        f"The cover should evoke the institution {org} and the role of {role}, but only through symbolic imagery. "
        f"Leave clear negative space at the top and bottom for a designer to add typography later. "
        f"Output: a single illustration, sharp, print-ready, 1024x1280 vertical."
    )


async def generate_one(api_key: str, apostila: dict) -> bytes | None:
    prompt = build_prompt(apostila)
    chat = LlmChat(
        api_key=api_key,
        session_id=f"cover-{apostila['id']}-{uuid.uuid4().hex[:8]}",
        system_message="You generate professional editorial book cover illustrations.",
    )
    chat.with_model("gemini", MODEL_ID).with_params(modalities=["image", "text"])
    msg = UserMessage(text=prompt)
    try:
        text, images = await chat.send_message_multimodal_response(msg)
    except Exception as e:
        print(f"  ⚠️  generation failed: {e}")
        return None
    if not images:
        print(f"  ⚠️  no image returned. text={text[:100] if text else ''}")
        return None
    return base64.b64decode(images[0]["data"])


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Regenerate even if cover_url exists")
    parser.add_argument("--only", type=str, default="", help="Restrict to organizations matching this substring")
    parser.add_argument("--limit", type=int, default=0, help="Cap total images generated (0 = no cap)")
    args = parser.parse_args()

    api_key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
    if not api_key:
        print("ERROR: EMERGENT_LLM_KEY not set in /app/backend/.env")
        return

    mongo_url = os.environ["MONGO_URL"]
    db_name = os.environ["DB_NAME"]
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]

    apostilas = await db.apostilas.find({}, {"_id": 0}).to_list(1000)
    if args.only:
        apostilas = [a for a in apostilas if args.only.lower() in a.get("organization", "").lower()]

    target = []
    for a in apostilas:
        if not args.force and a.get("cover_url"):
            continue
        target.append(a)
    if args.limit:
        target = target[: args.limit]

    print(f"Total apostilas: {len(apostilas)} | will generate: {len(target)}")
    if not target:
        print("Nothing to do (use --force to overwrite existing covers).")
        client.close()
        return

    success = 0
    for i, a in enumerate(target, 1):
        print(f"[{i}/{len(target)}] {a.get('title', '')[:60]} ({a.get('organization')})")
        img_bytes = await generate_one(api_key, a)
        if not img_bytes:
            continue
        filename = f"{a['id']}.png"
        out_path = COVER_DIR / filename
        out_path.write_bytes(img_bytes)
        cover_url = f"/api/files/cover/{filename}"
        await db.apostilas.update_one({"id": a["id"]}, {"$set": {"cover_url": cover_url}})
        success += 1
        print(f"  ✓ saved: {out_path.name} ({len(img_bytes) // 1024} KB)")
        # tiny pause to be polite with rate limits
        await asyncio.sleep(0.5)

    print(f"\nDone. {success}/{len(target)} covers generated.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
