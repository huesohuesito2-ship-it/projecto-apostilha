# PRD — ConcursoAprova

## Original Problem Statement
Site de venda de apostilas em PDF para concursos públicos (PM-GO, PF, INSS, PRF, etc.) com pagamento via PIX/Cartão (Mercado Pago), liberação automática, painel "Meus Pedidos", painel admin completo e configuração dinâmica de credenciais.

## User Choices
- Pagamento: PIX e cartão com Mercado Pago
- Login: Email + senha (JWT)
- Liberação: Automática após pagamento
- Visual: Sério/profissional tipo Gran Cursos
- Painel admin: Completo (CRUD apostilas, dashboard, MP config, cupons, avaliações)
- Preço: R$ 49,99 por apostila (decisão final do usuário na iteração 2)

## Architecture
- **Backend**: FastAPI + MongoDB + Mercado Pago + Resend (email) + pypdf/reportlab (watermark)
- **Frontend**: React 19 + react-router-dom + Tailwind + Cabinet Grotesk + IBM Plex Sans
- **Auth**: bcrypt + PyJWT (Bearer header preferred sobre cookie httpOnly)
- **Email**: Resend com fallback gracioso (log no console se RESEND_API_KEY vazio)
- **Anti-pirataria PDF**: Watermark gravado em cada página com email + nome + ID pedido

## Implemented

### Iteração 1 (Apr 25, 2026 — primeira sessão)
- ✅ Auth JWT (register/login/me/logout) + admin seed idempotente
- ✅ CRUD apostilas (admin) + 6 apostilas seed (PM-GO, PF, INSS, PRF, PC-GO, CBM-GO)
- ✅ Upload PDF + capa via multipart
- ✅ Orders: criar, listar, refresh status MP automático
- ✅ Mercado Pago dinâmico (credenciais em DB, gerenciáveis pelo admin)
- ✅ PIX QR code + copia/cola; Cartão via Checkout Pro
- ✅ Webhook resiliente (background tasks)
- ✅ Admin: aprovar/rejeitar pedido, dashboard com KPIs, top apostilas, faturamento 7 dias
- ✅ PDF gating (apenas comprador aprovado)
- ✅ Landing page premium + catálogo + detalhes + login/cadastro + checkout PIX + Meus Pedidos + Admin (5 tabs)

### Iteração 2 (Apr 25, 2026 — segunda sessão) 🆕
- ✅ Preço unificado em R$ 49,99 em todas as apostilas
- ✅ **Sistema de cupons** (CRUD admin) — percentual ou valor fixo, validade, limite de usos
  - Seed: PRIMEIRO10 (10% off) e ESTUDA15 (15% off, 100 usos)
- ✅ **Recuperação de senha** (forgot/reset com tokens de 1h)
- ✅ **Email transacional** via Resend (mock log se sem API key) — confirmação de aprovação
- ✅ **Watermark anti-pirataria gravado no PDF** (todas as páginas: email + nome + ID pedido em diagonal + bordas)
- ✅ **Visualizador PDF embutido** em /ler/{apostilaId} (iframe + botão de download)
- ✅ **Avaliações de alunos** (1-5 estrelas + comentário) — só compradores aprovados podem avaliar
- ✅ **Página FAQ** com 10 perguntas (acordeão acessível)
- ✅ **Admin: aba Cupons** (CRUD completo)
- ✅ **Admin: aba Avaliações** (moderar/deletar)
- ✅ **Acessibilidade**: aria-labels, focus rings, role=radio, aria-checked, aria-hidden em ícones decorativos
- ✅ **CORS resiliente** com `allow_origin_regex` para qualquer subdomínio do preview
- ✅ Header com link FAQ; Footer com link FAQ
- ✅ Fix watermark: RFC 5987 filename* encoding para suportar caracteres unicode (em-dash) no título
- ✅ Fix auth helper: precedência Authorization header > cookie (evita stale-cookie cross-contamination)

## Test Status
- **Iteração 2**: 21/21 backend tests passed (incluindo watermark com bytes "Licenciado para..." validados no PDF)
- **Iteração 1**: 25/25 backend tests passed (regression válida)

## Test Credentials
- Admin: `admin@concursoaprova.com.br` / `Admin@2026!` (seed idempotente)
- Test users: criar via `/cadastro`

### Iteração 3 (Apr 25, 2026 — terceira sessão) 🆕
- ✅ **Tela admin de configuração da Resend API** (`/donaspainel → Email`)
  - Salva api_key/sender_email/sender_name em DB (collection `email_config`, singleton `id=default`)
  - DB sobrepõe .env quando preenchido; fallback para .env quando DB vazio; fallback para mock se nenhum dos dois
  - Botão "Remover API key" para voltar ao .env/mock
  - Endpoint POST `/api/admin/email-config/test` para envio de e-mail de teste com feedback (ok/mock/erro)
  - API key mascarada na resposta (primeiros 4 + últimos 4 visíveis)
- ✅ **Histórico de uso de cupons no painel admin** (`/donaspainel → Cupons`)
  - Resumo agregado no topo: cupons usados, pedidos, aprovados, desconto total concedido
  - Tabela com KPIs por código de cupom (PRIMEIRO10: 3 pedidos, R$ 15 desconto, R$ 134.97 receita)
  - Botão de gráfico em cada linha que expande painel inline com lista detalhada de pedidos (data, cliente, apostila, valor, desconto, status)
  - Endpoints: `GET /admin/coupons-summary`, `GET /admin/coupons/{id}/usage`

## Test Status
- **Iteração 3**: 22/22 backend tests passed (após fix do contrato POST /admin/email-config/test em mock mode)
- **Iteração 2**: 21/21 backend tests passed
- **Iteração 1**: 25/25 backend tests passed

## Backlog / Next Tasks
- [ ] **P0 (setup)**: Configurar credenciais reais do Mercado Pago via `/donaspainel → Mercado Pago`
- [ ] **P0 (setup)**: Configurar webhook URL no painel MP: `<backend>/api/webhooks/mercadopago`
- [ ] **P0 (setup)**: Criar API key na Resend e configurar via `/donaspainel → Email` (não precisa mais do .env)
- [ ] **P0 (setup)**: Upload dos PDFs reais e capas para as 44 apostilas via painel admin
- [ ] **P2**: Cupons direcionados (válidos só para certas apostilas/organizações)
- [ ] **P2**: Página "Sobre", termos de uso, política de privacidade
- [ ] **P2**: Recomendação cruzada (quem comprou X também comprou Y)
- [ ] **P3**: StreamingResponse para PDFs >50MB
- [ ] **P3**: Cache de PDFs com watermark por (apostila, user)
- [ ] **P3**: Webhook signature verification HMAC-SHA256
- [ ] **P3**: Refatorar server.py em routers/ + services/

## Notes
- Banco: MongoDB local (test_database). Collections: users, apostilas, orders, mp_config, coupons, reviews, password_reset_tokens
- Variáveis: MONGO_URL, DB_NAME, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, FRONTEND_URL, RESEND_API_KEY, SENDER_EMAIL, SENDER_NAME
- API key Resend: vazio = mock (log para console). Para produção: criar conta em resend.com → API Keys → adicionar ao .env e reiniciar backend

## 2026-12 — Autenticação profissional (e-mail OTP)
- Cadastro (nome completo + e-mail + senha ≥8) -> código de 6 dígitos por e-mail (válido 10 min, 5 tentativas, reenvio após 60s) -> conta verificada e login automático.
- Login bloqueia contas não verificadas (403 EMAIL_NAO_VERIFICADO -> redireciona para /verificar-email). Lockout de login: 5 falhas = 15 min.
- Esqueci a senha por código: /esqueci-senha -> /redefinir-senha (código + nova senha). Não vaza se o e-mail existe.
- E-mail: Emergent managed email (backend/emailer.py, EMERGENT_EMAIL_KEY) por padrão; se o admin salvar chave Resend própria em /donaspainel -> E-mail, ela tem prioridade. Sem chave nenhuma = modo mock (log).
- seed_admin não sobrescreve mais a senha do admin existente.
- Testes: /app/auth_testing.md, /app/scripts/set_auth_code.py, /app/test_reports/iteration_5.json.
- PENDENTE: EMERGENT_EMAIL_KEY ainda não chegou no processo do backend do preview (e-mails só em log até chegar/deploy). Checkout (próxima fase). Apostila PM-GO (gerador /app/scripts/gerar_apostila_pmgo.py) não concluída.

## 2026-12 — Remoção do badge + redesign institucional
- Badge "Made with Emergent" removido de vez (âncora #emergent-badge e script emergent-main.js saíram de public/index.html; title duplicado removido; lang pt-BR).
- Redesign: Header (barra utilitária + link ativo), Footer (selos PIX/cartão/SSL/garantia), Landing (hero sóbrio, faixa de confiança, "Diversos concursos", passos, depoimentos, garantia, CTA final), Catálogo (filtros corrigidos), detalhe (buy box sticky corrigido), index.css (seleção, foco, reduced-motion). Testes: /app/test_reports/iteration_6.json.
- Backlog: depoimentos/números ("+35 Mil aprovações", "Carlos M.") são texto de exemplo definido pelo dono — trocar por dados reais antes do lançamento; filtro de 44 organizações como select; páginas Meus Pedidos/Pagamento/FAQ ainda no estilo anterior.

## 2026-12 — Capas editoriais + cards
- CoverArt reescrito: capa estilo livro (serifa Playfair, moldura dupla dourada, paleta por categoria: militar/PF-PRF/civil/tribunais/TCs/fazenda/prefeitura, padrão por hash). paletteFor mantido (usado no Admin).
- Novo components/ApostilaCard.jsx (horizontal p/ destaques, vertical p/ catálogo e "Diversos concursos"). Hero com 3 capas em leque (sem depoimento fictício).

## 2026-12 — Hall de Simulados
- Backend: /app/backend/simulados.py (router) + simulados_seed.py (2 simulados [EXEMPLO]: 1 grátis, 1 pago R$19,90). Coleções: simulados, sim_questions, sim_attempts. Pedidos de simulado reutilizam /api/orders com simulado_id (item_type="simulado"); acesso = preço 0 ou pedido aprovado. Soft delete em simulados.
- Endpoints: GET /simulados, /simulados/{id}, /simulados/{id}/ranking, POST /simulados/{id}/start, GET /attempts/{id}, PUT /attempts/{id}/answers, POST /attempts/{id}/finish, GET /me/attempts; admin: /admin/simulados (CRUD), /admin/simulados/{id}/questions, /admin/questions/{id}, /admin/simulados/{id}/import (CSV ; ou ,), /admin/simulados-template.csv.
- Frontend: /simulados, /simulados/:id, /prova/:attemptId (cronômetro, cartão de respostas, autosave), /resultado/:attemptId (gabarito comentado, por disciplina), /meus-simulados (evolução com recharts); aba Simulados no admin; seção na Landing.
- Backlog: cupom no checkout de simulado, simulados por disciplina/banco de questões, comentário em vídeo, caderno de erros, modo treino por matéria.

## Changelog — Dez/2026: Profissionalização do catálogo
- Admin: formulário rápido + "Salvar e adicionar outra", duplicar apostila, fixar no topo (pin_order), selos (Lançamento/Mais vendida/Edital publicado), preço "de/por".
- Rota automática por produto: /concurso/{org_slug}/{role_slug} (slug único, sufixo -2, -3…).
- Busca no header (/api/search), detalhe da apostila mais completo (breadcrumb, relacionadas, barra de compra mobile).
- Novo visual: Meus Pedidos, Pagamento PIX, FAQ (categorias + busca).
- Testes: /app/test_reports/iteration_8.json (backend 16/16, frontend 97%).
## Backlog
- P1: não salvar pedido pendente quando Mercado Pago falha; resetar cupom ao trocar de produto; mostrar de/por e selo na busca do header; "Destaque" só para is_featured.
- P2: dividir AdminPage.jsx em módulos; decidir se selo inválido / original_price<=price devem ser ignorados (hoje retorna 400).

## Changelog — Edital gratuito
- Admin: campo "Edital do concurso (PDF)" no formulário da apostila (enviar/trocar/remover; requer apostila salva). Armazenado no Emergent Object Storage (backend/storage.py, prefixo concursoaprova/editais/).
- Público: GET /api/apostilas/{id}/edital (sem login, só apostilas publicadas). Página do produto mostra "Ler edital" e "Baixar". A apostila paga continua só após pagamento aprovado.
- Testes: /app/test_reports/iteration_9.json (backend 12/12, frontend 100%).
- Backlog P2: apagar objeto antigo ao trocar edital; esconder edital_path nas respostas públicas; mostrar tamanho em KB quando < 1 MB; try/catch no remover edital.


### Iteração (Dez 2026) — Indicação + Saldo
- ✅ Link de indicação por usuário (`/?ref=CODE`, capturado em localStorage e enviado no cadastro) — comissão de 20% do valor pago em dinheiro (PIX/cartão) em TODAS as compras do indicado, creditada ao aprovar o pedido (idempotente)
- ✅ Saldo (não sacável): usado no checkout total ou parcial (`use_balance` em POST /api/orders); pedido 100% coberto é aprovado na hora; falha no MP devolve o saldo; rejeição devolve saldo
- ✅ Adicionar saldo via PIX/cartão (Mercado Pago): POST /api/wallet/topups (R$10–2000), crédito automático via webhook/polling
- ✅ Página `/saldo` (saldo, extrato, indicados, link com copiar/WhatsApp) + badge "Saldo" no header
- Backend: `backend/wallet.py`; coleções `wallet_transactions`, `topups`; campos em `users`: balance, referral_code, referred_by
- ⚠️ Definir `FRONTEND_URL` (https://seu-dominio) no backend/.env na VPS: usado em links dos e-mails e no webhook do Mercado Pago
- Testes: iteration_10 (backend 13/14 + fix de float drift aplicado)

### Iteração (Dez 2026) — Concursos (banner → várias apostilas)
- ✅ Entidade Concurso (`backend/concursos.py`, coleção `concursos`): nome, banca, descrição, banner, publicado. Concursos derivados das apostilas existentes aparecem automaticamente (virtuais, banner gerado).
- ✅ Site: seção "Escolha seu concurso" na home (banners) → `/concurso/:slug` lista todas as apostilas (cargos) do concurso, vendidas individualmente
- ✅ Admin: aba "Concursos" (criar/editar, enviar banner, "Adicionar apostila" com concurso pré-preenchido; "Salvar e adicionar outra" já existente no form)
- Testes: iteration_14 (9/9 backend + UI desktop/mobile)

## 2026-12-18 — Projeto trazido do GitHub e colocado em execução
- Criados backend/.env e frontend/.env (gitignored); dependências Python/yarn instaladas; backend, frontend e MongoDB rodando.
- E-mail (Emergent managed) e Object Storage (EMERGENT_STORAGE_KEY) provisionados; envio real de e-mail testado com sucesso.
- Mercado Pago continua sem credenciais (configurar em /donaspainel). Chave Resend própria do usuário: adicionar em /donaspainel -> E-mail quando o projeto estiver pronto.

## 2026-12 — Formulário de apostila simplificado + editais no concurso
- Concurso agora guarda Banca, Status do edital, Data da prova, Escolaridade e vários editais (PDF com nome). Apostilas herdam (info_custom=false) ou personalizam (info_custom=true); editar o concurso propaga às não personalizadas.
- Migração idempotente no startup (concursos.migrate_catalog): copia info/editais legados das apostilas para o concurso (dedup por sha256); apostilas só ganham metadados info_custom/edital_sha256.
- Form (AdminApostilaForm.jsx): select de concurso, campos automáticos (páginas do PDF, módulos = linhas do sumário, última atualização mês/ano) com "Editar manualmente", seção Avançado recolhida, capa/PDF antes de salvar, defaults de bônus/diferenciais em Configurações, obrigatórios: Título, Concurso, Cargo, Preço. "Duplicar" abre o form preenchido.
- Público: apostila retorna `editais` (concurso + edital legado diferente); GET /api/concursos/{slug}/editais/{id}. Testes: test_reports/iteration_15.json.

## 2026-12 — Ajuste automático de texto em banners e capas
- lib/fitText.js: quebra por palavra inteira + fonte reduzida até caber (mín. legível; "…" só em palavra inteira após 3 linhas). Usado em CoverArt (título e cargo nunca perdem palavras) e BannerName (nome em área própria, sem sobrepor as capas).
- Concurso ganhou `short_name` (campo "Nome curto" em Novo/Editar concurso); APIs públicas de apostila retornam `org_short_name`. Cards de apostila: concurso em uma linha, banca/páginas em outra, sem truncar. Busca, simulados e carteira quebram linha em vez de cortar.
- Testes: test_reports/iteration_16.json (prints em test_reports/screens_iter16/).

### Setup no Emergent (Dez 2026)
- Projeto importado do GitHub; .env criados (backend/frontend), dependências instaladas, serviços rodando.
- E-mail: Emergent managed email (EMERGENT_EMAIL_KEY) ativo e testado (202). Chave Resend própria do usuário: configurar depois pelo painel admin (/api/admin/email-config), tem prioridade sobre a chave gerenciada.

### Redesign visual do site público (Dez 2026)
- Estilo "sóbrio e institucional": azul-marinho + branco/cinza, acento único azul (blue-700). Dourado/âmbar removido do site público (estrelas de avaliação mantêm cor própria). Capas geradas unificadas em tons de azul-marinho.
- Paleta slate sobrescrita em tailwind.config.js (800/900/950). Cantos levemente arredondados (rounded-md) em botões, cartões e campos. Painel admin sem redesenho intencional.
- Também: reembolso (form público + aba admin + e-mails), atividade em tempo real no dashboard, e-mail gerenciado Emergent ativo.
