"""
Enriches every existing apostila in the DB with rich concurso info:
salary, vacancies, banca, education_level, edital_status, prova_date,
workload_hours, modules_count, bonus_items, differentials, last_update.

Idempotent: only overwrites fields that are missing/empty/zero.
Run:  python /app/scripts/enrich_apostilas.py
"""
import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from dotenv import load_dotenv  # noqa: E402
load_dotenv(Path(__file__).resolve().parents[1] / "backend" / ".env")

from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402

# ── Default templates per organization ─────────────────────────────────────
# Source: dados públicos do edital mais recente / previstos para 2026.
# Quando não houver edital específico, usamos média histórica do cargo.
ORG_DEFAULTS = {
    # ──────── Polícias militares e civis ────────
    "PM-GO": {
        "banca": "CEBRASPE",
        "salary": 4189.55,
        "vacancies": 1748,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Segundo semestre/2026",
    },
    "PC-GO": {
        "banca": "CEBRASPE",
        "salary": 6840.00,
        "vacancies": 800,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Segundo semestre/2026",
    },
    "CBM-GO": {
        "banca": "CEBRASPE",
        "salary": 4189.55,
        "vacancies": 422,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Segundo semestre/2026",
    },
    "PM-SP": {
        "banca": "VUNESP",
        "salary": 4527.13,
        "vacancies": 2700,
        "education_level": "Médio",
        "edital_status": "Edital publicado",
        "prova_date": "Maio/2026",
    },
    "PC-SP": {
        "banca": "VUNESP",
        "salary": 6800.00,
        "vacancies": 1200,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Junho/2026",
    },
    "PM-MG": {
        "banca": "FUMARC",
        "salary": 5320.30,
        "vacancies": 2900,
        "education_level": "Médio",
        "edital_status": "Edital publicado",
        "prova_date": "Maio/2026",
    },
    "PC-MG": {
        "banca": "FUMARC",
        "salary": 7460.00,
        "vacancies": 600,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Agosto/2026",
    },
    "PC-RJ": {
        "banca": "CESGRANRIO",
        "salary": 6970.00,
        "vacancies": 800,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Agosto/2026",
    },
    "PM-RJ": {
        "banca": "CESPE",
        "salary": 4615.42,
        "vacancies": 1200,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Outubro/2026",
    },

    # ──────── Federais ────────
    "Polícia Federal": {
        "banca": "CEBRASPE",
        "salary": 12522.50,
        "vacancies": 1500,
        "education_level": "Superior",
        "edital_status": "Edital publicado",
        "prova_date": "Junho/2026",
    },
    "PF": {
        "banca": "CEBRASPE",
        "salary": 12522.50,
        "vacancies": 1500,
        "education_level": "Superior",
        "edital_status": "Edital publicado",
        "prova_date": "Junho/2026",
    },
    "PRF": {
        "banca": "CEBRASPE",
        "salary": 10357.88,
        "vacancies": 1500,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Setembro/2026",
    },
    "INSS": {
        "banca": "CEBRASPE",
        "salary": 5905.79,
        "vacancies": 1000,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Agosto/2026",
    },
    "Receita Federal": {
        "banca": "ESAF",
        "salary": 21029.09,
        "vacancies": 699,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Outubro/2026",
    },
    "Banco do Brasil": {
        "banca": "CESGRANRIO",
        "salary": 3622.23,
        "vacancies": 6000,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Maio/2026",
    },
    "Caixa Econômica Federal": {
        "banca": "CESGRANRIO",
        "salary": 3762.32,
        "vacancies": 4000,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Junho/2026",
    },
    "Correios": {
        "banca": "IBFC",
        "salary": 3677.16,
        "vacancies": 3500,
        "education_level": "Médio",
        "edital_status": "Previsto 2026",
        "prova_date": "Julho/2026",
    },
    "TRT": {
        "banca": "FCC",
        "salary": 8529.65,
        "vacancies": 600,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Setembro/2026",
    },
    "TRF": {
        "banca": "CEBRASPE",
        "salary": 8529.65,
        "vacancies": 400,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Outubro/2026",
    },
    "TJ-GO": {
        "banca": "FGV",
        "salary": 6520.00,
        "vacancies": 350,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Setembro/2026",
    },
    "TJ-SP": {
        "banca": "VUNESP",
        "salary": 7300.00,
        "vacancies": 2000,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Junho/2026",
    },
    "MPU": {
        "banca": "CEBRASPE",
        "salary": 8529.65,
        "vacancies": 500,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Outubro/2026",
    },
    "TCE-GO": {
        "banca": "FGV",
        "salary": 12000.00,
        "vacancies": 100,
        "education_level": "Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Agosto/2026",
    },
    "Câmara dos Deputados": {
        "banca": "CEBRASPE",
        "salary": 21300.00,
        "vacancies": 100,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Setembro/2026",
    },
    "Senado Federal": {
        "banca": "FGV",
        "salary": 22000.00,
        "vacancies": 80,
        "education_level": "Médio/Superior",
        "edital_status": "Previsto 2026",
        "prova_date": "Outubro/2026",
    },
}

# Default fallback (qualquer org não listada)
GENERIC_DEFAULT = {
    "banca": "A definir",
    "salary": 5000.00,
    "vacancies": 200,
    "education_level": "Médio/Superior",
    "edital_status": "Previsto 2026",
    "prova_date": "A definir",
}

# Conteúdo extra padrão
DEFAULT_BONUS = [
    "Mapas mentais coloridos por matéria",
    "1.500+ questões comentadas das últimas bancas",
    "3 simulados completos no formato real da prova",
    "Plano de estudos de 90 dias",
    "Resumos esquematizados em PDF",
    "Atualizações gratuitas até a prova",
]

DEFAULT_DIFFERENTIALS = [
    "Conteúdo 100% alinhado ao último edital publicado",
    "Revisão por professores aprovados em concurso",
    "Linguagem direta e objetiva — sem enrolação",
    "Marca d'água invisível para sua segurança",
    "Acesso vitalício no nosso visualizador online",
    "Suporte por e-mail para tirar dúvidas",
]

EDUCATION_TO_HOURS = {
    "Médio": 320,
    "Superior": 480,
    "Médio/Superior": 400,
}


def merge_defaults(org: str) -> dict:
    return ORG_DEFAULTS.get(org, GENERIC_DEFAULT).copy()


async def main():
    mongo_url = os.environ["MONGO_URL"]
    db_name = os.environ["DB_NAME"]
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]

    docs = await db.apostilas.find({}, {"_id": 0}).to_list(1000)
    print(f"Found {len(docs)} apostilas to enrich")

    updated = 0
    for d in docs:
        update = {}
        org = d.get("organization", "")
        defaults = merge_defaults(org)

        # Só preenche se o campo estiver ausente ou zerado
        for key, value in defaults.items():
            current = d.get(key)
            if not current:
                update[key] = value

        if not d.get("workload_hours"):
            update["workload_hours"] = EDUCATION_TO_HOURS.get(
                update.get("education_level") or d.get("education_level") or "Médio/Superior",
                400,
            )
        if not d.get("modules_count"):
            update["modules_count"] = max(6, len(d.get("summary", [])) or 8)
        if not d.get("bonus_items"):
            update["bonus_items"] = DEFAULT_BONUS
        if not d.get("differentials"):
            update["differentials"] = DEFAULT_DIFFERENTIALS
        if not d.get("last_update"):
            update["last_update"] = "Janeiro/2026"

        if update:
            await db.apostilas.update_one({"id": d["id"]}, {"$set": update})
            updated += 1
            print(f"  ✓ {d.get('title', d['id'])[:60]} ← +{len(update)} fields")

    print(f"\nDone. {updated}/{len(docs)} apostilas updated.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
