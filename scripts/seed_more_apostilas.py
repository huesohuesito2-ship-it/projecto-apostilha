"""Bulk-insert new apostilas matching the user's screenshots."""
import os
import sys
import uuid
from datetime import datetime, timezone

# Load env
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")

from pymongo import MongoClient

client = MongoClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

now = datetime.now(timezone.utc).isoformat()

# Apostilas to add (skipping ones already in DB: PRF, INSS, PF, PM-GO, PC-GO, CBM-GO)
NEW_APOSTILAS = [
    {
        "title": "SEDES-DF — Secretaria de Desenvolvimento Social do DF",
        "subtitle": "1.197 vagas · Salários até R$ 8.904,26",
        "organization": "SEDES-DF", "role_target": "Diversos cargos",
        "pages": 920,
        "description": "Apostila completa para o concurso da Secretaria de Desenvolvimento Social do Distrito Federal. Material atualizado com toda a teoria, questões comentadas e simulados focados nas bancas mais cobradas.",
        "summary": ["Língua Portuguesa", "Raciocínio Lógico-Matemático", "Direito Constitucional", "Direito Administrativo", "Atualidades", "Política Social Brasileira", "SUAS — Sistema Único de Assistência Social", "Informática"],
    },
    {
        "title": "Banco do Brasil — Escriturário",
        "subtitle": "Edição 2026 · Foco em CESGRANRIO",
        "organization": "Banco do Brasil", "role_target": "Escriturário",
        "pages": 880,
        "description": "Apostila para o concurso do Banco do Brasil — cargo de Escriturário. Conteúdo voltado para a banca CESGRANRIO com ênfase em conhecimentos bancários, matemática financeira e atendimento.",
        "summary": ["Língua Portuguesa", "Matemática Financeira", "Conhecimentos Bancários", "Atendimento ao Cliente", "Vendas e Negociação", "Atualidades do Mercado Financeiro", "Probabilidade e Estatística", "Inglês Bancário"],
    },
    {
        "title": "OAB — Exame de Ordem Unificado",
        "subtitle": "1ª e 2ª fase · Tudo o que cai",
        "organization": "OAB", "role_target": "Bacharel em Direito",
        "pages": 1450,
        "description": "Material premium para o Exame de Ordem da OAB (FGV). Cobre as 17 disciplinas da 1ª fase + dicas para a 2ª fase, com mais de 2.000 questões comentadas.",
        "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Civil", "Direito Processual Civil", "Direito Penal", "Direito Processual Penal", "Direito do Trabalho", "Direito Tributário", "Direito Empresarial", "Ética e Estatuto da OAB", "Filosofia do Direito", "Direitos Humanos", "Direito Internacional", "Direito Ambiental", "Direito do Consumidor", "ECA e Direito da Criança", "Direito Previdenciário"],
    },
    {
        "title": "Petrobras — Carreira Júnior 2026",
        "subtitle": "Técnicos e profissionais de nível superior",
        "organization": "Petrobras", "role_target": "Diversos cargos",
        "pages": 1080,
        "description": "Apostila completa para o concurso da Petrobras nas carreiras Júnior. Banca CESGRANRIO, com conteúdo técnico-profissional, conhecimentos básicos e específicos por área.",
        "summary": ["Língua Portuguesa", "Matemática", "Língua Inglesa", "Conhecimentos Específicos por área", "Informática", "Engenharia de Produção", "Segurança do Trabalho", "Meio Ambiente"],
    },
    {
        "title": "TJ-SC — Tribunal de Justiça de Santa Catarina",
        "subtitle": "Técnico e Analista Judiciário",
        "organization": "TJ-SC", "role_target": "Técnico Judiciário",
        "pages": 980,
        "description": "Apostila para o concurso do Tribunal de Justiça de Santa Catarina. Conteúdo direcionado à banca FGV/CESPE com foco em direito constitucional, civil e processual.",
        "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Civil", "Direito Processual Civil", "Direito Penal", "Lei Orgânica do TJ-SC", "Língua Portuguesa", "Raciocínio Lógico"],
    },
    {
        "title": "TJ-CE — Tribunal de Justiça do Ceará",
        "subtitle": "Técnico Judiciário · Edição completa",
        "organization": "TJ-CE", "role_target": "Técnico Judiciário",
        "pages": 960,
        "description": "Material atualizado para o concurso do Tribunal de Justiça do Ceará. Cobre toda a parte de direito, lei orgânica do TJ-CE e disciplinas básicas.",
        "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Civil e Processual", "Direito Penal e Processual", "Lei Orgânica TJ-CE", "Língua Portuguesa", "Informática", "Atualidades do Ceará"],
    },
    {
        "title": "Carreiras Jurídicas — Magistratura e MP",
        "subtitle": "Foco em Juiz e Promotor de Justiça",
        "organization": "Carreiras Jurídicas", "role_target": "Magistrado / Promotor",
        "pages": 1620,
        "description": "Apostila premium para quem mira Magistratura ou Ministério Público. Cobre todas as disciplinas das duas fases (objetiva + dissertativa) com jurisprudência selecionada.",
        "summary": ["Direito Constitucional Avançado", "Direito Administrativo", "Direito Civil", "Direito Processual Civil", "Direito Penal", "Direito Processual Penal", "Direito Empresarial", "Direito Tributário", "Direito do Trabalho e Processual Trabalhista", "Direitos Humanos", "Filosofia do Direito", "Sociologia Jurídica"],
    },
    {
        "title": "Prefeitura de Senador Canedo/GO",
        "subtitle": "1.420 vagas + 4.515 CR · Edital 2026",
        "organization": "Pref. Senador Canedo", "role_target": "Diversos cargos",
        "pages": 760,
        "description": "Apostila para o megaconcurso da Prefeitura de Senador Canedo/GO. Inclui partes comum e específica para os cargos de nível médio e superior.",
        "summary": ["Língua Portuguesa", "Matemática Básica", "Conhecimentos Gerais e Atualidades", "Lei Orgânica do Município", "Direito Administrativo Básico", "Informática", "Saúde Pública (para área de saúde)", "Educação (para área de educação)"],
    },
    {
        "title": "MF — Ministério da Fazenda · Auditor",
        "subtitle": "Auditor Fiscal e Analista",
        "organization": "MF", "role_target": "Auditor Fiscal",
        "pages": 1320,
        "description": "Apostila completíssima para o concurso do Ministério da Fazenda. Foco em direito tributário, contabilidade e administração financeira da União.",
        "summary": ["Direito Tributário", "Direito Constitucional", "Direito Administrativo", "Contabilidade Geral e Pública", "Administração Financeira e Orçamentária", "Língua Portuguesa", "Raciocínio Lógico", "Economia"],
    },
    {
        "title": "PCDF — Polícia Civil do Distrito Federal",
        "subtitle": "Agente e Escrivão · 50 + 100 CR vagas",
        "organization": "PCDF", "role_target": "Agente / Escrivão",
        "pages": 1140,
        "description": "Material atualizado para PCDF — Agente e Escrivão. Conteúdo alinhado com o último edital, foco em direito penal, processo penal e legislação especial.",
        "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Penal", "Direito Processual Penal", "Legislação Especial (Drogas, Estatuto do Desarmamento)", "Criminologia", "Língua Portuguesa", "Raciocínio Lógico", "Atualidades"],
    },
    {
        "title": "CPU-RN — Concurso Público Unificado do RN",
        "subtitle": "175 + CR vagas · Vários cargos",
        "organization": "CPU-RN", "role_target": "Diversos cargos",
        "pages": 820,
        "description": "Apostila para o Concurso Público Unificado do Rio Grande do Norte. Conteúdo abrangente para múltiplos cargos do Executivo estadual.",
        "summary": ["Língua Portuguesa", "Raciocínio Lógico", "Direito Constitucional", "Direito Administrativo", "Lei Orgânica do RN", "Atualidades do Rio Grande do Norte", "Informática", "Ética no Serviço Público"],
    },
    {
        "title": "RFB — Receita Federal · Auditor Fiscal",
        "subtitle": "Carreira mais cobiçada do Brasil",
        "organization": "RFB", "role_target": "Auditor Fiscal",
        "pages": 1480,
        "description": "Apostila estratégica para Auditor-Fiscal da Receita Federal. Salários acima de R$ 26 mil. Material com profundidade em tributário, comércio exterior e contabilidade.",
        "summary": ["Direito Tributário Avançado", "Direito Aduaneiro", "Direito Constitucional Tributário", "Contabilidade Geral", "Auditoria", "Comércio Internacional", "Língua Portuguesa", "Raciocínio Lógico-Quantitativo", "Inglês Técnico"],
    },
    {
        "title": "ALE-RR — Assembleia Legislativa de Roraima",
        "subtitle": "220 vagas + CR · Salários até R$ 19.486",
        "organization": "ALE-RR", "role_target": "Diversos cargos",
        "pages": 880,
        "description": "Apostila para o concurso da Assembleia Legislativa de Roraima. Conteúdo de processo legislativo, regimento interno, e disciplinas básicas para os cargos.",
        "summary": ["Direito Constitucional", "Direito Administrativo", "Processo Legislativo", "Regimento Interno ALE-RR", "Língua Portuguesa", "Raciocínio Lógico", "Informática", "Atualidades de Roraima"],
    },
    {
        "title": "PM-AL — Polícia Militar de Alagoas",
        "subtitle": "Soldado · 1.060 vagas",
        "organization": "PM-AL", "role_target": "Soldado",
        "pages": 860,
        "description": "Apostila completa para Soldado da Polícia Militar de Alagoas. Inclui legislação militar específica, direitos humanos e conhecimentos básicos.",
        "summary": ["Língua Portuguesa", "Matemática", "Direito Constitucional", "Direito Penal Militar", "Direito Administrativo", "Direitos Humanos", "Lei Orgânica PM-AL", "Atualidades de Alagoas"],
    },
    {
        "title": "Magistratura e Ministérios Públicos dos Estados",
        "subtitle": "Magistrado e Promotor · Carreiras de elite",
        "organization": "Magistratura e MP", "role_target": "Magistrado / Promotor",
        "pages": 1700,
        "description": "Material premium para concursos de Magistratura Estadual e Ministério Público. Aprofundamento total em todas as áreas do Direito + atualidades jurisprudenciais.",
        "summary": ["Direito Constitucional Avançado", "Direito Civil Aprofundado", "Direito Penal e Processual", "Direito Administrativo", "Direito Tributário", "Direito Empresarial", "Direitos Humanos", "Filosofia e Sociologia do Direito", "Direito Eleitoral", "Direito Ambiental"],
    },
    {
        "title": "Câmara dos Deputados — Analista Legislativo",
        "subtitle": "40 + CR vagas · R$ 21.328,08",
        "organization": "Câmara dos Deputados", "role_target": "Analista Legislativo",
        "pages": 1180,
        "description": "Apostila para o concurso da Câmara dos Deputados. Foco em processo legislativo federal, técnica legislativa e direito constitucional.",
        "summary": ["Direito Constitucional", "Processo Legislativo Federal", "Regimento Interno da Câmara", "Direito Administrativo", "Língua Portuguesa Avançada", "Técnica Legislativa", "Atualidades Políticas", "Raciocínio Lógico"],
    },
    {
        "title": "SEFAZ-CE — Secretaria da Fazenda do Ceará",
        "subtitle": "Auditor Fiscal · Carreira tributária",
        "organization": "SEFAZ-CE", "role_target": "Auditor Fiscal",
        "pages": 1280,
        "description": "Material para o concurso de Auditor Fiscal da Secretaria da Fazenda do Ceará. Salários iniciais altos, foco em tributário estadual e contabilidade.",
        "summary": ["Direito Tributário (foco ICMS-CE)", "Direito Constitucional Tributário", "Direito Administrativo", "Contabilidade Geral e de Custos", "Auditoria", "Administração Financeira", "Língua Portuguesa", "Raciocínio Lógico-Matemático"],
    },
]

inserted = 0
skipped = 0
for item in NEW_APOSTILAS:
    # Skip if same title already exists
    if db.apostilas.find_one({"title": item["title"]}):
        skipped += 1
        continue
    doc = {
        **item,
        "id": str(uuid.uuid4()),
        "price": 49.99,
        "is_published": True,
        "cover_url": None,
        "pdf_filename": None,
        "created_at": now,
    }
    db.apostilas.insert_one(doc)
    inserted += 1

total = db.apostilas.count_documents({})
print(f"Inserted: {inserted}  |  Skipped (already existed): {skipped}  |  Total in DB: {total}")
