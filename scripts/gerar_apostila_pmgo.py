"""
Gera uma apostila completa de PM-GO com 700-900 páginas em PDF, usando Claude Sonnet 4.5.

Estrutura:
  - Capa com logo ConcursoAprova
  - Sumário automático
  - 11 partes (matérias) com vários capítulos cada
  - Banco de 300+ questões comentadas no final
  - Cabeçalho "ConcursoAprova" + número da página em todas as páginas

Saída:
  - PDF em /app/backend/uploads/pdfs/{apostila_id}.pdf
  - Atualiza pdf_filename na apostila PM-GO no MongoDB
  - Log progresso em /app/scripts/apostilas_output/logs/{apostila_id}.log
"""
import asyncio
import os
import sys
import re
import time
from pathlib import Path
from datetime import datetime

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from dotenv import load_dotenv  # noqa: E402
load_dotenv(Path(__file__).resolve().parents[1] / "backend" / ".env")

from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402
from emergentintegrations.llm.chat import LlmChat, UserMessage  # noqa: E402

from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle  # noqa: E402
from reportlab.lib.units import cm  # noqa: E402
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT, TA_CENTER  # noqa: E402
from reportlab.lib.colors import HexColor, black, white  # noqa: E402
from reportlab.platypus import (  # noqa: E402
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, KeepTogether
)
from reportlab.platypus.tableofcontents import TableOfContents  # noqa: E402
from reportlab.pdfgen import canvas as rl_canvas  # noqa: E402
from reportlab.pdfbase import pdfmetrics  # noqa: E402
from reportlab.pdfbase.ttfonts import TTFont  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
PDF_DIR = ROOT / "backend" / "uploads" / "pdfs"
LOGO_PATH = ROOT / "frontend" / "public" / "brand" / "logo.png"
LOG_DIR = ROOT / "scripts" / "apostilas_output" / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
PDF_DIR.mkdir(parents=True, exist_ok=True)

MODEL = "claude-haiku-4-5-20251001"
PROVIDER = "anthropic"

NAVY = HexColor("#0f172a")
AMBER = HexColor("#f59e0b")
SLATE = HexColor("#475569")
LIGHT_GRAY = HexColor("#f1f5f9")

# ── Currículo PM-GO Soldado (CEBRASPE) ────────────────────────────────────
CURRICULO = [
    {
        "parte": "PARTE I — LÍNGUA PORTUGUESA",
        "alvo_paginas": 90,
        "capitulos": [
            "Compreensão e interpretação de textos: tipos textuais, gêneros, coerência e coesão",
            "Ortografia oficial: emprego das letras, acentuação gráfica, uso do hífen",
            "Morfologia: classes de palavras (substantivo, adjetivo, verbo, pronome, advérbio, conjunção, preposição, numeral, artigo, interjeição)",
            "Sintaxe da oração e do período: termos essenciais, integrantes e acessórios; orações coordenadas e subordinadas",
            "Concordância verbal e nominal — regras gerais e casos especiais",
            "Regência verbal e nominal; uso da crase",
            "Pontuação: vírgula, ponto-e-vírgula, dois-pontos, travessão, parênteses",
            "Semântica: sinonímia, antonímia, polissemia, denotação e conotação",
            "Redação oficial: padrões de comunicação militar e administrativa",
        ],
    },
    {
        "parte": "PARTE II — MATEMÁTICA E RACIOCÍNIO LÓGICO-QUANTITATIVO",
        "alvo_paginas": 80,
        "capitulos": [
            "Conjuntos numéricos, operações fundamentais e propriedades",
            "Razão, proporção, regra de três simples e composta, porcentagem",
            "Juros simples e compostos, descontos comerciais",
            "Equações e inequações de 1º e 2º graus, sistemas lineares",
            "Funções: afim, quadrática, exponencial e logarítmica",
            "Geometria plana e espacial: áreas, volumes e teoremas",
            "Estatística básica: medidas de tendência central e dispersão; gráficos",
            "Análise combinatória e probabilidade",
            "Lógica proposicional: conectivos, tabelas-verdade, equivalências, argumentação",
            "Sequências numéricas, problemas e desafios típicos de banca CEBRASPE",
        ],
    },
    {
        "parte": "PARTE III — DIREITO CONSTITUCIONAL",
        "alvo_paginas": 110,
        "capitulos": [
            "Constituição: conceito, classificação e supremacia constitucional",
            "Princípios fundamentais (arts. 1º a 4º da CF/88) com análise jurisprudencial",
            "Direitos e garantias fundamentais (art. 5º) — análise inciso a inciso",
            "Direitos sociais, nacionalidade, direitos políticos, partidos políticos",
            "Organização do Estado: União, Estados, Municípios, DF e Territórios; repartição de competências",
            "Administração pública: princípios constitucionais (art. 37) e servidores públicos",
            "Organização dos Poderes: Legislativo, Executivo e Judiciário — funções e estrutura",
            "Funções essenciais à Justiça: MP, AGU, Defensoria Pública, Advocacia",
            "Defesa do Estado e das instituições democráticas; segurança pública (art. 144)",
            "Aplicação prática: jurisprudência STF e STJ recentes (2023-2026)",
        ],
    },
    {
        "parte": "PARTE IV — DIREITO ADMINISTRATIVO",
        "alvo_paginas": 100,
        "capitulos": [
            "Conceito, fontes e princípios da administração pública",
            "Organização administrativa: administração direta e indireta; autarquias, fundações, empresas estatais",
            "Atos administrativos: conceito, requisitos, atributos, classificação, extinção",
            "Poderes administrativos: vinculado, discricionário, hierárquico, disciplinar, regulamentar, de polícia",
            "Servidores públicos: regime jurídico, direitos, deveres, responsabilidades",
            "Improbidade administrativa (Lei 8.429/92 com redação atualizada)",
            "Processo administrativo (Lei 9.784/99) e licitações e contratos (Lei 14.133/21)",
            "Responsabilidade civil do Estado",
            "Controle da administração pública: interno, externo, judicial",
        ],
    },
    {
        "parte": "PARTE V — DIREITO PENAL E PENAL MILITAR",
        "alvo_paginas": 120,
        "capitulos": [
            "Princípios do Direito Penal e aplicação da lei penal no tempo e espaço",
            "Teoria do crime: fato típico, antijuridicidade, culpabilidade",
            "Causas de exclusão de ilicitude e culpabilidade — com foco em legítima defesa policial",
            "Crimes contra a pessoa: homicídio, lesão corporal, ameaça, sequestro",
            "Crimes contra o patrimônio: furto, roubo, extorsão, estelionato",
            "Crimes contra a Administração Pública: peculato, corrupção, prevaricação",
            "Crimes contra a fé pública e a paz pública",
            "Código Penal Militar (Decreto-Lei 1.001/69) — Parte Geral",
            "Crimes militares em tempo de paz: violência contra superior/inferior, deserção, abandono de posto",
            "Crimes militares próprios e impróprios — diferenças e jurisprudência",
            "Lei de Drogas (Lei 11.343/06), Estatuto do Desarmamento (Lei 10.826/03), Lei Maria da Penha (Lei 11.340/06)",
        ],
    },
    {
        "parte": "PARTE VI — DIREITO PROCESSUAL PENAL E PROCESSUAL PENAL MILITAR",
        "alvo_paginas": 70,
        "capitulos": [
            "Inquérito policial e Inquérito Policial Militar (IPM)",
            "Ação penal: pública, privada, condicionada e incondicionada",
            "Prisão e medidas cautelares: prisão em flagrante, preventiva, temporária",
            "Provas no processo penal: testemunhal, pericial, documental",
            "Procedimentos processuais e recursos",
            "Especificidades do processo penal militar (Decreto-Lei 1.002/69)",
        ],
    },
    {
        "parte": "PARTE VII — DIREITOS HUMANOS",
        "alvo_paginas": 60,
        "capitulos": [
            "Conceito, fundamentos e características dos direitos humanos",
            "Declaração Universal dos Direitos Humanos (1948) e tratados internacionais",
            "Pacto de San José da Costa Rica e sistema interamericano",
            "Direitos humanos na Constituição Federal de 1988",
            "Atuação policial e direitos humanos: uso progressivo da força, abordagem, prisão",
            "Estatuto da Criança e do Adolescente (ECA), Estatuto do Idoso, Lei do Racismo",
        ],
    },
    {
        "parte": "PARTE VIII — LEGISLAÇÃO ESPECÍFICA PM-GO",
        "alvo_paginas": 90,
        "capitulos": [
            "Constituição do Estado de Goiás — dispositivos sobre segurança pública",
            "Lei nº 8.033/75 — Estatuto dos Militares do Estado de Goiás",
            "Lei nº 15.704/06 — Código Disciplinar dos Militares do Estado de Goiás",
            "Lei nº 16.901/10 — Carreira de Praças da PM-GO",
            "Regulamento Disciplinar e organização administrativa da PMGO",
            "Hierarquia e disciplina militar; honras, continências e sinais de respeito",
            "Direitos, deveres e prerrogativas do policial militar",
        ],
    },
    {
        "parte": "PARTE IX — HISTÓRIA E GEOGRAFIA DE GOIÁS",
        "alvo_paginas": 70,
        "capitulos": [
            "Formação histórica de Goiás: bandeirantes, ciclo do ouro, decadência colonial",
            "Goiás no Império e Primeira República",
            "Construção de Goiânia (1933) e desenvolvimento moderno do estado",
            "Aspectos físicos: relevo, clima, hidrografia, vegetação (Cerrado)",
            "População, economia e produção agropecuária",
            "Patrimônio cultural goiano: cidades históricas, festas, gastronomia",
            "Atualidades de Goiás: política, economia, infraestrutura recente",
        ],
    },
    {
        "parte": "PARTE X — INFORMÁTICA E ATUALIDADES",
        "alvo_paginas": 50,
        "capitulos": [
            "Conceitos básicos: hardware, software, sistemas operacionais (Windows, Linux)",
            "Aplicativos de escritório (Word, Excel, LibreOffice) — funções essenciais",
            "Internet, intranet, navegadores e correio eletrônico",
            "Segurança da informação: vírus, malware, criptografia, backup",
            "Atualidades nacionais e internacionais (eleições, geopolítica, economia 2024-2026)",
        ],
    },
    {
        "parte": "PARTE XI — BANCO DE QUESTÕES COMENTADAS",
        "alvo_paginas": 140,
        "capitulos": [
            "30 questões comentadas de Língua Portuguesa (estilo CEBRASPE certo/errado)",
            "30 questões comentadas de Matemática e RLM",
            "40 questões comentadas de Direito Constitucional",
            "40 questões comentadas de Direito Administrativo",
            "50 questões comentadas de Direito Penal e Penal Militar",
            "30 questões comentadas de Direitos Humanos",
            "30 questões comentadas de Legislação PM-GO",
            "30 questões comentadas de História e Geografia de Goiás",
            "20 questões comentadas de Informática e Atualidades",
            "Simulado final integrado (50 questões com gabarito comentado)",
        ],
    },
]

APOSTILA_ID_CACHE = {}


def log(msg, log_file=None):
    line = f"[{datetime.now().strftime('%H:%M:%S')}] {msg}"
    print(line, flush=True)
    if log_file:
        with open(log_file, "a", encoding="utf-8") as f:
            f.write(line + "\n")


def build_prompt_capitulo(parte, capitulo, alvo_palavras):
    return f"""Você é um professor de cursinho preparatório de altíssimo nível, autor de apostila premium para o concurso de Soldado da Polícia Militar de Goiás (PM-GO 2026, banca CEBRASPE).

Escreva o capítulo a seguir com **profundidade técnica de aprovado**:

PARTE: {parte}
CAPÍTULO: {capitulo}

EXIGÊNCIAS OBRIGATÓRIAS:
1. Conteúdo teórico completo, denso e didático (mínimo {alvo_palavras} palavras).
2. Cite **artigos de lei** com número, parágrafo e inciso quando aplicável.
3. Inclua **exemplos práticos** aplicados à realidade da PM-GO.
4. Use **subtítulos hierárquicos** (## e ###) para organizar.
5. Use **listas e tópicos** para destacar pontos-chave.
6. **Destaque jurisprudência relevante** do STF/STJ quando couber (com referência: ex. "STF, RE 999.999/2024").
7. Inclua um quadro "ATENÇÃO PEGADINHAS DA BANCA" no final, com 3-5 armadilhas típicas da CEBRASPE sobre o tema.
8. Inclua 5 **questões de fixação no estilo CEBRASPE** (certo/errado) com gabarito e comentário ao final do capítulo.
9. Linguagem técnica mas direta — sem enrolação, sem palavras de mais.
10. Formato: Markdown limpo (##, ###, **negrito**, listas).

NÃO inclua a palavra "Capítulo" no início, apenas o título do tópico. NÃO inclua introduções genéricas tipo "Vamos estudar...". Vá direto ao conteúdo.

Escreva agora o capítulo completo:"""


async def gerar_capitulo(api_key, parte, capitulo, alvo_palavras, tentativa=1, log_file=None):
    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"pmgo-{int(time.time()*1000)}",
            system_message="Você é um professor especialista em concursos de PM, autor de apostilas premium.",
        )
        chat.with_model(PROVIDER, MODEL).with_params(temperature=0.4, max_tokens=4000)
        prompt = build_prompt_capitulo(parte, capitulo, alvo_palavras)
        msg = UserMessage(text=prompt)
        response = await chat.send_message(msg)
        if isinstance(response, str):
            return response
        return str(response)
    except Exception as e:
        log(f"  ⚠ tentativa {tentativa} falhou: {e}", log_file)
        if tentativa < 3:
            await asyncio.sleep(5 * tentativa)
            return await gerar_capitulo(api_key, parte, capitulo, alvo_palavras, tentativa + 1, log_file)
        return f"\n[ERRO: capítulo '{capitulo}' não pôde ser gerado após 3 tentativas]\n"


# ── Markdown muito simples → ReportLab Paragraph ──
def md_to_paragraphs(text, styles):
    """Convert markdown-ish text into ReportLab flowables."""
    flowables = []
    if not text:
        return flowables
    # Normalize line endings
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = text.split("\n")
    buffer = []

    def flush_buffer():
        if buffer:
            joined = " ".join(buffer).strip()
            if joined:
                # Convert **bold** → <b>bold</b>
                joined = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", joined)
                # Convert *italic* → <i>italic</i>
                joined = re.sub(r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)", r"<i>\1</i>", joined)
                # Escape XML chars except those we just added
                # Reportlab Paragraph accepts limited HTML; keep <b> <i>
                try:
                    flowables.append(Paragraph(joined, styles["body"]))
                    flowables.append(Spacer(1, 4))
                except Exception:
                    # Fallback: strip tags
                    safe = re.sub(r"<[^>]+>", "", joined)
                    flowables.append(Paragraph(safe, styles["body"]))
            buffer.clear()

    for line in lines:
        stripped = line.strip()
        if not stripped:
            flush_buffer()
            continue
        if stripped.startswith("### "):
            flush_buffer()
            flowables.append(Spacer(1, 6))
            flowables.append(Paragraph(stripped[4:], styles["h3"]))
        elif stripped.startswith("## "):
            flush_buffer()
            flowables.append(Spacer(1, 10))
            flowables.append(Paragraph(stripped[3:], styles["h2"]))
        elif stripped.startswith("# "):
            flush_buffer()
            flowables.append(Spacer(1, 12))
            flowables.append(Paragraph(stripped[2:], styles["h2"]))
        elif stripped.startswith(("- ", "• ", "* ")):
            flush_buffer()
            content = stripped[2:].strip()
            content = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", content)
            flowables.append(Paragraph(f"• {content}", styles["bullet"]))
        elif re.match(r"^\d+[\.\)] ", stripped):
            flush_buffer()
            content = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", stripped)
            flowables.append(Paragraph(content, styles["bullet"]))
        else:
            buffer.append(stripped)
    flush_buffer()
    return flowables


def build_styles():
    base = getSampleStyleSheet()
    styles = {
        "title": ParagraphStyle("title", parent=base["Title"], fontName="Helvetica-Bold", fontSize=32, leading=38, textColor=NAVY, alignment=TA_CENTER, spaceAfter=14),
        "subtitle": ParagraphStyle("subtitle", parent=base["Normal"], fontName="Helvetica", fontSize=14, leading=20, textColor=SLATE, alignment=TA_CENTER, spaceAfter=10),
        "part": ParagraphStyle("part", parent=base["Heading1"], fontName="Helvetica-Bold", fontSize=22, leading=28, textColor=NAVY, alignment=TA_LEFT, spaceBefore=18, spaceAfter=12, borderPadding=(0, 0, 8, 0), borderColor=AMBER, borderWidth=0),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], fontName="Helvetica-Bold", fontSize=16, leading=22, textColor=NAVY, spaceBefore=12, spaceAfter=8),
        "h3": ParagraphStyle("h3", parent=base["Heading3"], fontName="Helvetica-Bold", fontSize=13, leading=18, textColor=SLATE, spaceBefore=8, spaceAfter=4),
        "body": ParagraphStyle("body", parent=base["BodyText"], fontName="Helvetica", fontSize=11, leading=16, textColor=black, alignment=TA_JUSTIFY, spaceAfter=4),
        "bullet": ParagraphStyle("bullet", parent=base["BodyText"], fontName="Helvetica", fontSize=11, leading=16, textColor=black, leftIndent=18, alignment=TA_JUSTIFY, spaceAfter=2),
        "tagline": ParagraphStyle("tagline", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=10, leading=12, textColor=AMBER, alignment=TA_CENTER, spaceAfter=4),
    }
    return styles


def header_footer(canvas, doc):
    canvas.saveState()
    width, height = A4
    # Header strip
    canvas.setFillColor(NAVY)
    canvas.rect(0, height - 1.2 * cm, width, 1.2 * cm, stroke=0, fill=1)
    canvas.setFillColor(white)
    canvas.setFont("Helvetica-Bold", 10)
    canvas.drawString(2 * cm, height - 0.78 * cm, "ConcursoAprova")
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(AMBER)
    canvas.drawRightString(width - 2 * cm, height - 0.78 * cm, "PM-GO Soldado · Edição 2026")
    # Footer
    canvas.setStrokeColor(LIGHT_GRAY)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.2 * cm, width - 2 * cm, 1.2 * cm)
    canvas.setFillColor(SLATE)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(2 * cm, 0.8 * cm, "ConcursoAprova · Apostilas Premium")
    canvas.drawRightString(width - 2 * cm, 0.8 * cm, f"Página {doc.page}")
    canvas.restoreState()


def build_cover(styles):
    flowables = []
    flowables.append(Spacer(1, 4 * cm))
    if LOGO_PATH.exists():
        try:
            img = Image(str(LOGO_PATH), width=6 * cm, height=6 * cm)
            img.hAlign = "CENTER"
            flowables.append(img)
        except Exception:
            pass
    flowables.append(Spacer(1, 0.5 * cm))
    flowables.append(Paragraph("CONCURSOAPROVA", styles["tagline"]))
    flowables.append(Spacer(1, 2 * cm))
    flowables.append(Paragraph("Polícia Militar<br/>de Goiás", styles["title"]))
    flowables.append(Spacer(1, 0.4 * cm))
    flowables.append(Paragraph("Soldado · 2026", styles["subtitle"]))
    flowables.append(Spacer(1, 0.2 * cm))
    flowables.append(Paragraph("Apostila Completa · Banca CEBRASPE", styles["subtitle"]))
    flowables.append(Spacer(1, 4 * cm))
    flowables.append(Paragraph("Material premium revisado por aprovados.<br/>Acesso vitalício · Atualizações até a prova.", styles["subtitle"]))
    flowables.append(PageBreak())
    return flowables


def build_apresentacao(styles):
    flowables = []
    flowables.append(Paragraph("Apresentação", styles["part"]))
    flowables.append(Paragraph(
        "Bem-vindo à apostila premium <b>ConcursoAprova</b> para o concurso de Soldado da "
        "Polícia Militar de Goiás (PM-GO) — Edição 2026, alinhada ao último edital da banca CEBRASPE.",
        styles["body"]))
    flowables.append(Spacer(1, 8))
    flowables.append(Paragraph(
        "Este material foi estruturado para entregar a você o que realmente cai na prova: "
        "teoria densa, exemplos aplicados à realidade da PMGO, jurisprudência atualizada do STF e STJ, "
        "armadilhas típicas da banca e mais de 300 questões comentadas no formato CEBRASPE certo/errado.",
        styles["body"]))
    flowables.append(Spacer(1, 8))
    flowables.append(Paragraph(
        "<b>Como estudar com esta apostila:</b>",
        styles["body"]))
    for item in [
        "Reserve 4 a 6 horas por dia, dividindo em blocos de 50 minutos com pausas curtas.",
        "Faça as questões de fixação ao final de cada capítulo antes de avançar.",
        "Use o banco final de questões como simulado, no tempo real da prova.",
        "Revise os blocos 'ATENÇÃO PEGADINHAS DA BANCA' a cada 7 dias.",
    ]:
        flowables.append(Paragraph(f"• {item}", styles["bullet"]))
    flowables.append(Spacer(1, 12))
    flowables.append(Paragraph(
        "Boa caminhada — sua aprovação começa aqui.<br/><b>Equipe ConcursoAprova</b>",
        styles["body"]))
    flowables.append(PageBreak())
    return flowables


def build_sumario(styles, curriculo):
    flowables = []
    flowables.append(Paragraph("Sumário", styles["part"]))
    flowables.append(Spacer(1, 6))
    for parte in curriculo:
        flowables.append(Paragraph(f"<b>{parte['parte']}</b>", styles["h2"]))
        for cap in parte["capitulos"]:
            flowables.append(Paragraph(f"• {cap}", styles["bullet"]))
        flowables.append(Spacer(1, 4))
    flowables.append(PageBreak())
    return flowables


async def main():
    api_key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
    if not api_key:
        print("ERRO: EMERGENT_LLM_KEY ausente no .env")
        return

    mongo_url = os.environ["MONGO_URL"]
    db_name = os.environ["DB_NAME"]
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]

    apostila = await db.apostilas.find_one(
        {"organization": "PM-GO"}, {"_id": 0}
    )
    if not apostila:
        print("ERRO: apostila PM-GO não encontrada no DB")
        return

    aid = apostila["id"]
    log_file = LOG_DIR / f"{aid}.log"
    log_file.write_text("", encoding="utf-8")
    log(f"📚 Iniciando geração da apostila PM-GO (id={aid})", log_file)
    log(f"   título: {apostila.get('title')}", log_file)
    log(f"   modelo: {MODEL}", log_file)

    # 1) Gerar conteúdo de todos os capítulos
    capitulos_geradas = []
    total_caps = sum(len(p["capitulos"]) for p in CURRICULO)
    counter = 0
    # Cada chamada Claude com max_tokens=4000 entrega ~2500-3000 palavras = ~9-10 páginas.
    # 90 capítulos × ~3000 palavras = ~270k palavras = ~770 páginas. ✅
    ALVO_PALAVRAS_FIXO = 2800
    for parte in CURRICULO:
        log(f"\n▶ {parte['parte']}  ({len(parte['capitulos'])} cap.)", log_file)
        capitulos_geradas.append({"parte": parte["parte"], "caps": []})
        for cap in parte["capitulos"]:
            counter += 1
            t0 = time.time()
            log(f"  [{counter}/{total_caps}] {cap[:60]}", log_file)
            text = await gerar_capitulo(api_key, parte["parte"], cap, ALVO_PALAVRAS_FIXO, log_file=log_file)
            elapsed = int(time.time() - t0)
            words = len(text.split())
            log(f"     ✓ {words} palavras em {elapsed}s", log_file)
            capitulos_geradas[-1]["caps"].append({"titulo": cap, "texto": text})

    # 2) Montar PDF
    log("\n📄 Montando PDF…", log_file)
    out_path = PDF_DIR / f"{aid}.pdf"
    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=1.8 * cm,
        bottomMargin=1.8 * cm,
        title="Apostila PM-GO Soldado 2026 — ConcursoAprova",
        author="ConcursoAprova",
    )
    styles = build_styles()
    flowables = []
    flowables.extend(build_cover(styles))
    flowables.extend(build_apresentacao(styles))
    flowables.extend(build_sumario(styles, CURRICULO))

    for parte_data in capitulos_geradas:
        flowables.append(Paragraph(parte_data["parte"], styles["part"]))
        flowables.append(Spacer(1, 6))
        for cap in parte_data["caps"]:
            flowables.append(Paragraph(cap["titulo"], styles["h2"]))
            flowables.extend(md_to_paragraphs(cap["texto"], styles))
            flowables.append(Spacer(1, 14))
        flowables.append(PageBreak())

    doc.build(flowables, onFirstPage=lambda c, d: None, onLaterPages=header_footer)
    log(f"✅ PDF salvo em {out_path} ({out_path.stat().st_size // 1024} KB)", log_file)

    # 3) Atualizar MongoDB
    pdf_filename = f"{aid}.pdf"
    await db.apostilas.update_one({"id": aid}, {"$set": {"pdf_filename": pdf_filename}})
    log(f"✅ MongoDB atualizado: pdf_filename={pdf_filename}", log_file)
    log("🎉 Concluído!", log_file)
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
