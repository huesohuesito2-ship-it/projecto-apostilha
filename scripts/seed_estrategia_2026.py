"""Adiciona 20 apostilas estratégicas baseadas no levantamento da Estratégia Concursos 2026."""
import os
import uuid
from datetime import datetime, timezone
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")
from pymongo import MongoClient

client = MongoClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
now = datetime.now(timezone.utc).isoformat()

NEW = [
    # ──── POLICIAIS (alta procura) ────
    {"title": "PMERJ — Polícia Militar do Rio de Janeiro",
     "subtitle": "2.100 vagas · Soldado e Oficial",
     "organization": "PMERJ", "role_target": "Soldado / Oficial", "pages": 920,
     "description": "Apostila completa para o concurso da PMERJ. Material atualizado para Soldado (nível médio) e Oficial (nível superior), com legislação militar fluminense e direitos humanos.",
     "summary": ["Língua Portuguesa", "Matemática", "Direito Constitucional", "Direito Penal Militar", "Direito Administrativo", "Direitos Humanos", "Legislação PMERJ", "Atualidades"]},
    {"title": "PM-SP — Polícia Militar de São Paulo",
     "subtitle": "4.200 vagas · Soldado e Aluno-Oficial",
     "organization": "PM-SP", "role_target": "Soldado", "pages": 880,
     "description": "Apostila para o megaconcurso da PM-SP com previsão de 4.200 vagas em 2026. Foco em legislação paulista, direito penal militar e provas físicas.",
     "summary": ["Língua Portuguesa", "Matemática", "História de São Paulo", "Direito Constitucional", "Direito Penal Militar", "Direitos Humanos", "Legislação PM-SP", "Informática"]},
    {"title": "PMDF — Polícia Militar do Distrito Federal",
     "subtitle": "Soldado · Banca Cebraspe",
     "organization": "PMDF", "role_target": "Soldado", "pages": 940,
     "description": "Material completo para PMDF, banca CEBRASPE. Inclui legislação distrital, direitos humanos e questões inéditas no padrão Cebraspe.",
     "summary": ["Língua Portuguesa CESPE", "Matemática", "Direito Constitucional", "Direito Administrativo", "Direito Penal e Processual", "Direitos Humanos", "Legislação PMDF", "Atualidades do DF"]},
    {"title": "PC-RJ — Polícia Civil do Rio de Janeiro",
     "subtitle": "414 vagas · Salários até R$ 26.981",
     "organization": "PC-RJ", "role_target": "Inspetor / Delegado", "pages": 1080,
     "description": "Apostila para Polícia Civil do RJ. Cargos com altos salários (até R$ 26 mil para Delegado). Conteúdo de criminologia, legislação especial e direitos humanos.",
     "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Penal", "Direito Processual Penal", "Criminologia", "Legislação Especial (Drogas, Estatuto do Desarmamento)", "Direitos Humanos", "Atualidades do RJ"]},
    {"title": "PC-BA — Polícia Civil da Bahia",
     "subtitle": "750 vagas · Investigador, Escrivão e Delegado",
     "organization": "PC-BA", "role_target": "Investigador / Escrivão / Delegado", "pages": 980,
     "description": "Apostila completa para Polícia Civil da Bahia, banca Instituto AOCP. 750 vagas previstas para 2026.",
     "summary": ["Direito Constitucional", "Direito Penal", "Direito Processual Penal", "Direito Administrativo", "Criminologia", "Legislação Especial", "Português", "Raciocínio Lógico"]},
    {"title": "PC-PR — Polícia Civil do Paraná",
     "subtitle": "Delegado, Agente e Papiloscopista · Salário até R$ 22 mil",
     "organization": "PC-PR", "role_target": "Delegado / Agente / Papiloscopista", "pages": 1020,
     "description": "Material para os três cargos da PC-PR. Foco em direito penal, processual penal e legislação paranaense.",
     "summary": ["Direito Constitucional", "Direito Penal", "Direito Processual Penal", "Direito Administrativo", "Criminologia", "Medicina Legal (Papiloscopista)", "Português", "Legislação PC-PR"]},
    {"title": "Bombeiros RJ — Soldado SMTV",
     "subtitle": "1.500 vagas · Banca Instituto AOCP",
     "organization": "CBMERJ", "role_target": "Soldado SMTV", "pages": 720,
     "description": "Apostila para Soldado dos Bombeiros do Rio de Janeiro. 1.500 vagas previstas. Inclui primeiros socorros, prevenção de incêndio e legislação CBMERJ.",
     "summary": ["Língua Portuguesa", "Matemática", "Primeiros Socorros", "Prevenção e Combate a Incêndio", "Direito Constitucional", "Legislação CBMERJ", "Atualidades", "Informática"]},
    {"title": "Polícia Penal SP — Policial Penal",
     "subtitle": "2.200 vagas · Sistema penitenciário",
     "organization": "Polícia Penal SP", "role_target": "Policial Penal", "pages": 820,
     "description": "Material para Policial Penal de SP. 2.200 vagas previstas. Foco em execução penal, segurança e direito penal.",
     "summary": ["Direito Constitucional", "Direito Penal", "Lei de Execução Penal", "Direito Administrativo", "Direitos Humanos", "Português", "Raciocínio Lógico", "Atualidades"]},

    # ──── FISCAIS (salários TOP) ────
    {"title": "SEFAZ-DF — Auditor Fiscal do DF",
     "subtitle": "115 + 150 CR vagas · R$ 23.597",
     "organization": "SEFAZ-DF", "role_target": "Auditor Fiscal", "pages": 1380,
     "description": "Apostila premium para Auditor Fiscal da SEFAZ-DF. Banca CEBRASPE. Salários a partir de R$ 23 mil. Material de tributário aprofundado.",
     "summary": ["Direito Tributário", "Direito Constitucional Tributário", "Contabilidade Geral e Avançada", "Auditoria", "Administração Financeira", "Direito Empresarial", "Português CESPE", "Raciocínio Lógico-Quantitativo"]},
    {"title": "SEFAZ-RS — Auditor Fiscal e Analista Tributário",
     "subtitle": "Salários até R$ 38.230",
     "organization": "SEFAZ-RS", "role_target": "Auditor Fiscal", "pages": 1480,
     "description": "Material premium para Auditor Fiscal e Analista Tributário do RS. Salários competitivos chegam a R$ 38 mil.",
     "summary": ["Direito Tributário", "ICMS-RS Aprofundado", "Direito Constitucional", "Contabilidade Avançada", "Auditoria", "Direito Empresarial", "Administração Financeira", "Língua Portuguesa", "Raciocínio Lógico"]},
    {"title": "SEFAZ-BA — Auditor Fiscal e Agente de Tributos",
     "subtitle": "187 vagas · Salários até R$ 33.820",
     "organization": "SEFAZ-BA", "role_target": "Auditor Fiscal", "pages": 1420,
     "description": "Apostila para os cargos da SEFAZ-BA. Comissão formada e 187 vagas previstas. Foco em ICMS-BA e direito tributário.",
     "summary": ["Direito Tributário (foco ICMS-BA)", "Direito Constitucional", "Contabilidade Geral", "Auditoria", "Administração Financeira", "Direito Empresarial", "Português", "Raciocínio Lógico-Matemático"]},
    {"title": "SEFAZ-SC — Auditor Estadual de Finanças",
     "subtitle": "50 vagas · R$ 15.112",
     "organization": "SEFAZ-SC", "role_target": "Auditor Estadual", "pages": 1280,
     "description": "Material para Auditor da SEFAZ-SC. Comissão formada para 50 vagas em 2026.",
     "summary": ["Direito Tributário", "ICMS-SC", "Contabilidade Geral", "Direito Constitucional", "Administração Financeira", "Auditoria", "Português", "Raciocínio Lógico"]},
    {"title": "SEFAZ-TO — Auditor Fiscal",
     "subtitle": "100 + 100 CR vagas · R$ 23.874",
     "organization": "SEFAZ-TO", "role_target": "Auditor Fiscal", "pages": 1320,
     "description": "Apostila para Auditor Fiscal da SEFAZ-TO. 200 vagas previstas com salários acima de R$ 23 mil.",
     "summary": ["Direito Tributário", "ICMS-TO", "Contabilidade", "Direito Constitucional", "Auditoria", "Administração Financeira", "Língua Portuguesa", "Raciocínio Lógico"]},
    {"title": "ISS Goiânia — Auditor Fiscal de Tributos",
     "subtitle": "43-48 vagas previstas · R$ 20.427",
     "organization": "ISS Goiânia", "role_target": "Auditor Fiscal", "pages": 1180,
     "description": "Apostila estratégica para Auditor Fiscal da Prefeitura de Goiânia. Salários a partir de R$ 20 mil.",
     "summary": ["Direito Tributário Municipal", "ISSQN", "Direito Constitucional Tributário", "Contabilidade Pública", "Direito Administrativo", "Lei Orgânica de Goiânia", "Português", "Raciocínio Lógico"]},
    {"title": "ISS Manaus — Auditor Fiscal Municipal",
     "subtitle": "10 + 60 CR vagas · R$ 24.817",
     "organization": "ISS Manaus", "role_target": "Auditor Fiscal", "pages": 1240,
     "description": "Material premium para Auditor Fiscal de Manaus. Banca FCC, salários acima de R$ 24 mil.",
     "summary": ["Direito Tributário Municipal", "ISSQN Aprofundado", "Direito Constitucional", "Contabilidade Pública", "Auditoria", "Direito Administrativo", "Português", "Raciocínio Lógico"]},
    {"title": "ISS Porto Velho — Auditor Fiscal",
     "subtitle": "15 + 15 CR · Banca Cebraspe · R$ 32.301",
     "organization": "ISS Porto Velho", "role_target": "Auditor Fiscal", "pages": 1280,
     "description": "Apostila para Auditor Fiscal de Porto Velho. Um dos maiores salários municipais do Brasil: R$ 32 mil. Banca CEBRASPE.",
     "summary": ["Direito Tributário Municipal", "ISSQN", "Direito Constitucional", "Contabilidade Pública e Privada", "Auditoria Fiscal", "Direito Administrativo", "Português CESPE", "Raciocínio Lógico-Quantitativo"]},

    # ──── CONTROLE (alta visibilidade) ────
    {"title": "TCU — Auditor de Controle Externo",
     "subtitle": "100 vagas autorizadas · R$ 26.159",
     "organization": "TCU", "role_target": "Auditor de Controle Externo", "pages": 1620,
     "description": "Apostila premium para Auditor do TCU. Carreira de elite com 100 vagas autorizadas e salários a partir de R$ 26 mil. Foco em controle externo e auditoria.",
     "summary": ["Auditoria Governamental", "Controle Externo", "Direito Constitucional", "Direito Administrativo", "Contabilidade Pública", "Administração Financeira e Orçamentária", "Direito Tributário", "Direito Empresarial", "AFO", "Português CESPE"]},
    {"title": "CGU — Auditor e Técnico de Finanças",
     "subtitle": "500 vagas solicitadas · até R$ 18.033",
     "organization": "CGU", "role_target": "Auditor / Técnico", "pages": 1280,
     "description": "Material para Auditor e Técnico Federal de Finanças e Controle da CGU. 500 vagas solicitadas para 2026.",
     "summary": ["Auditoria Governamental", "Controle Interno", "Direito Constitucional", "Direito Administrativo", "Contabilidade Pública", "AFO", "Combate à Corrupção", "Português", "Raciocínio Lógico"]},
    {"title": "TCE-BA — Auditor de Controle Externo",
     "subtitle": "Comissão formada · R$ 37.589",
     "organization": "TCE-BA", "role_target": "Auditor", "pages": 1520,
     "description": "Apostila premium para Auditor do TCE-BA. Um dos maiores salários do controle estadual: R$ 37.589.",
     "summary": ["Auditoria Governamental", "Controle Externo", "Direito Constitucional", "Direito Administrativo", "Contabilidade Pública", "Administração Financeira e Orçamentária", "Direito Tributário", "Direito Empresarial", "Português", "Raciocínio Lógico"]},

    # ──── TRIBUNAIS / FEDERAL ────
    {"title": "AGU — Analista e Técnico",
     "subtitle": "403 vagas solicitadas",
     "organization": "AGU", "role_target": "Analista / Técnico", "pages": 1080,
     "description": "Apostila para os cargos administrativos da AGU. 403 vagas solicitadas para 2026.",
     "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Civil", "Direito Processual Civil", "Direito do Trabalho", "Língua Portuguesa", "Raciocínio Lógico", "Informática", "Atualidades"]},
    {"title": "ANATEL — Especialista em Regulação",
     "subtitle": "180 vagas solicitadas · R$ 8.053",
     "organization": "ANATEL", "role_target": "Diversos cargos", "pages": 980,
     "description": "Material para o concurso da Anatel. 180 vagas previstas para 2026 em diversas áreas.",
     "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Regulatório", "Telecomunicações", "Lei Geral das Telecomunicações", "Língua Portuguesa", "Raciocínio Lógico", "Informática"]},
]

inserted = 0
skipped = 0
for item in NEW:
    if db.apostilas.find_one({"title": item["title"]}):
        skipped += 1
        continue
    doc = {**item, "id": str(uuid.uuid4()), "price": 49.99,
           "is_published": True, "is_featured": False,
           "cover_url": None, "pdf_filename": None, "created_at": now}
    db.apostilas.insert_one(doc)
    inserted += 1

total = db.apostilas.count_documents({})
print(f"Inseridas: {inserted}  |  Já existiam: {skipped}  |  TOTAL no DB: {total}")
