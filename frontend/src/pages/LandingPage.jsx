import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ChevronDown, ShieldCheck, FileText, Lock, Award, ArrowRight, CheckCircle2, Sparkles, Quote, BadgeCheck, RotateCcw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ApostilaCard } from "@/components/ApostilaCard";
import { SimuladoCard } from "@/components/SimuladoCard";
import { ConcursoBanner } from "@/components/ConcursoBanner";
import { HeroCarousel } from "@/components/HeroCarousel";
import { ListChecks, Timer, BarChart3, Trophy } from "lucide-react";

const QUICK_FAQ = [
  { q: "Como recebo a apostila?", a: "Assim que o pagamento é confirmado (PIX em segundos; cartão pode levar até 24h), a apostila fica disponível na sua conta, em Meus Pedidos, para ler online e baixar em PDF." },
  { q: "Posso baixar de novo?", a: "Sim. O acesso é vitalício: você pode baixar o PDF novamente, quando quiser, em Meus Pedidos." },
  { q: "Serve para qual edital?", a: "Cada apostila é organizada conforme o edital e a banca do concurso indicado na página do produto. Confira o conteúdo programático antes de comprar." },
  { q: "Como funciona a garantia de 7 dias?", a: "Se a apostila não atender, você pode pedir reembolso em até 7 dias após a compra, pelo botão Reembolso em Meus Pedidos. A solicitação é analisada em até 5 dias úteis." },
];

function QuickFaq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="py-16 bg-white" data-testid="quick-faq-section">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-xs font-mono font-bold uppercase tracking-[0.15em] text-blue-800 mb-3 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Dúvidas</div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 mb-8">Perguntas rápidas</h2>
        <div className="border border-slate-200 rounded-md divide-y divide-slate-200">
          {QUICK_FAQ.map((f, i) => (
            <div key={f.q} data-testid={`quick-faq-item-${i}`}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="w-full flex items-center justify-between gap-4 text-left px-5 py-4 font-bold text-slate-900 hover:bg-slate-50" data-testid={`quick-faq-toggle-${i}`}>
                {f.q}
                <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open === i ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {open === i && <p className="px-5 pb-5 text-slate-700 leading-relaxed" data-testid={`quick-faq-answer-${i}`}>{f.a}</p>}
            </div>
          ))}
        </div>
        <Link to="/faq" className="inline-flex items-center gap-2 mt-6 font-bold text-blue-800 hover:text-blue-900" data-testid="quick-faq-all">
          Ver todas as perguntas <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [apostilas, setApostilas] = useState([]);
  const [others, setOthers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [sims, setSims] = useState([]);
  const [concursos, setConcursos] = useState([]);
  const [stats, setStats] = useState(null);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    // Backend already sorts: pinned (by position) → featured → newest
    api.get("/apostilas").then((r) => {
      const all = r.data;
      const top = all.filter((a) => a.is_pinned || a.is_featured);
      setApostilas((top.length ? top : all).slice(0, 6));
      setOthers(all);
    }).catch(() => {});
    api.get("/simulados").then((r) => setSims(r.data.slice(0, 3))).catch(() => {});
    api.get("/organizations").then((r) => setOrgs(r.data)).catch(() => {});
    api.get("/concursos").then((r) => setConcursos(r.data)).catch(() => {});
    api.get("/public/home-stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/public/reviews").then((r) => setReviews(r.data)).catch(() => {});
  }, []);

  // Newest apostilas not already shown in the top section (every new product shows up here automatically)
  const featuredIds = new Set(apostilas.map((a) => a.id));
  const otherApostilas = others.filter((a) => !featuredIds.has(a.id)).slice(0, 8);

  return (
    <div data-testid="landing-page">
      {/* HERO */}
      <section className="relative bg-slate-950 text-white overflow-hidden" data-testid="hero-section">
        <div className="absolute inset-0 bg-grid-dark opacity-60"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900/95 to-slate-900/80"></div>
        <div className="absolute -right-32 top-1/2 -translate-y-1/2 h-[640px] w-[640px] rounded-full bg-blue-600/15 blur-3xl"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 lg:pt-20 pb-8 lg:pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-7 fade-up">
              <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/30 px-3 py-1 mb-6">
                <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                <span className="text-xs font-mono uppercase tracking-[0.2em] text-blue-300">Edição 2026 · Concursos federais, estaduais e municipais</span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.04] text-white">
                Sua aprovação<br />
                <span className="text-blue-400">começa</span> com o<br />
                material certo.
              </h1>
              <p className="text-lg text-slate-300 mt-8 max-w-xl leading-relaxed">
                Apostilas premium em PDF para os principais concursos do Brasil. Conteúdo organizado por edital e banca, com teoria, questões comentadas e simulados.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 mt-10">
                <Link to="/apostilas" data-testid="hero-cta-catalog" className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-8 py-4 inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 focus:ring-offset-slate-950 rounded-md">
                  Ver apostilas <ArrowRight className="h-5 w-5" />
                </Link>
                {!user && (
                  <Link to="/cadastro" data-testid="hero-cta-register" className="border border-white/25 hover:bg-white hover:text-slate-900 text-white font-bold px-8 py-4 inline-flex items-center justify-center transition-colors rounded-md">
                    Criar conta grátis
                  </Link>
                )}
              </div>
              {stats && (
                <div className="grid grid-cols-3 gap-6 mt-12 pt-10 border-t border-white/10 max-w-xl">
                  <div data-testid="stat-students">
                    <div className="font-display text-3xl font-extrabold text-white">{stats.apostilas}</div>
                    <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Apostilas</div>
                  </div>
                  <div data-testid="stat-approvals">
                    <div className="font-display text-3xl font-extrabold text-white">{stats.concursos}</div>
                    <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Concursos</div>
                  </div>
                  <div data-testid="stat-rating">
                    <div className="font-display text-3xl font-extrabold text-white">{stats.simulados}</div>
                    <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Simulados</div>
                  </div>
                </div>
              )}
            </div>
            <div className="lg:col-span-5 relative hidden md:block" data-testid="hero-covers">
              <HeroCarousel items={others} />
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <section className="bg-slate-900 border-y border-white/10 overflow-hidden" aria-label="Concursos atendidos">
        <div className="flex animate-marquee py-4">
          {[...orgs, ...orgs, ...orgs, ...orgs].slice(0, 30).map((o, i) => (
            <div key={i} className="flex items-center gap-3 mx-8 whitespace-nowrap">
              <span className="text-blue-400 text-xs">◆</span>
              <span className="text-slate-300 font-display font-bold uppercase tracking-wider text-sm">{o.organization}</span>
              <span className="text-slate-400 font-mono text-xs">{o.count} {o.count === 1 ? "apostila" : "apostilas"}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CONCURSOS (banners) */}
      {concursos.length > 0 && (
        <section className="py-16 bg-slate-50 border-b border-slate-200" data-testid="concursos-section">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800 mb-4 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Escolha seu concurso</div>
            <h2 className="font-display text-3xl lg:text-4xl font-black tracking-tight text-slate-900">Um concurso, uma apostila para cada cargo.</h2>
            <p className="text-slate-600 mt-3 max-w-2xl">Abra o concurso e compre só a apostila do cargo que você vai disputar.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mt-10">
              {concursos.map((c) => <ConcursoBanner key={c.slug} c={c} />)}
            </div>
          </div>
        </section>
      )}

      {/* TRUST BADGES */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {[
              { icon: ShieldCheck, title: "Alinhado ao edital", desc: "Conteúdo organizado tópico por tópico conforme o edital de cada concurso." },
              { icon: Lock, title: "Pagamento seguro", desc: "PIX e cartão via Mercado Pago" },
              { icon: FileText, title: "Acesso vitalício", desc: "Baixe quantas vezes quiser" },
              { icon: Award, title: "Garantia de 7 dias", desc: "Satisfação ou seu dinheiro de volta" },
            ].map((b, i) => (
              <div key={i} className="flex items-start gap-4 py-8 sm:px-8 first:sm:pl-0" data-testid={`trust-badge-${i}`}>
                <div className="h-11 w-11 bg-slate-900 grid place-items-center shrink-0 border-b-2 border-blue-600">
                  <b.icon className="h-5 w-5 text-blue-400" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-display font-bold text-slate-900 leading-tight">{b.title}</div>
                  <div className="text-sm text-slate-600 mt-1 leading-snug">{b.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* NÚMEROS */}
      {stats && (
        <section className="bg-slate-900 text-white" data-testid="numbers-section">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-400 mb-8 flex items-center gap-3"><span className="h-px w-8 bg-blue-600"></span> A plataforma em números</div>
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 border border-white/10 rounded-md overflow-hidden">
              {[
                { v: stats.apostilas, l: "Apostilas publicadas", k: "apostilas" },
                { v: stats.concursos, l: "Concursos atendidos", k: "concursos" },
                { v: stats.simulados, l: "Simulados disponíveis", k: "simulados" },
                { v: stats.questions, l: "Questões em simulados", k: "questions" },
              ].map((n) => (
                <div key={n.k} className="bg-slate-900 p-6 sm:p-8" data-testid={`number-${n.k}`}>
                  <dd className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">{n.v}</dd>
                  <dt className="text-xs font-mono uppercase tracking-wider text-slate-400 mt-3">{n.l}</dt>
                </div>
              ))}
            </dl>
            {stats.rating_count > 0 && (
              <p className="text-sm text-slate-300 mt-5" data-testid="numbers-rating">
                Avaliação média dos alunos: <strong className="text-white">{stats.rating_avg.toFixed(1).replace(".", ",")}</strong> de 5, com base em {stats.rating_count} {stats.rating_count === 1 ? "avaliação" : "avaliações"}.
              </p>
            )}
          </div>
        </section>
      )}

      {/* FEATURED APOSTILAS */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-12">
            <div>
              <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800 mb-4 flex items-center gap-3">
                <span className="h-px w-8 bg-blue-700"></span> Em destaque
              </div>
              <h2 className="font-display text-3xl lg:text-4xl font-black tracking-tight text-slate-900">As apostilas mais procuradas do momento.</h2>
            </div>
            <Link to="/apostilas" className="text-sm font-bold text-slate-900 hover:text-blue-700 inline-flex items-center gap-1" data-testid="see-all-link">
              Ver todas <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {apostilas.map((a) => (
              <ApostilaCard key={a.id} a={a} variant="horizontal" showFeaturedTag={!!a.is_featured || !!a.is_pinned} testid={`apostila-card-${a.id}`} />
            ))}
          </div>
        </div>
      </section>

      {/* OUTROS CONCURSOS — non-featured grid (always under destaques) */}
      {otherApostilas.length > 0 && (
        <section className="py-20 bg-white" data-testid="other-apostilas-section">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-12">
              <div>
                <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800 mb-4 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Diversos concursos</div>
                <h2 className="font-display text-3xl lg:text-4xl font-black tracking-tight text-slate-900">Tem para todo perfil de aprovação.</h2>
                <p className="text-slate-600 mt-3 max-w-2xl">Materiais para os principais concursos federais, estaduais e municipais — todos com edição 2026 e acesso vitalício.</p>
              </div>
              <Link to="/apostilas" className="text-sm font-bold text-slate-900 hover:text-blue-700 inline-flex items-center gap-1" data-testid="see-all-others-link">
                Ver catálogo completo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {otherApostilas.map((a) => (
                <ApostilaCard key={a.id} a={a} testid={`other-apostila-card-${a.id}`} />
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link to="/apostilas" className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-8 py-4 transition-colors rounded-md" data-testid="other-cta-catalog">
                Ver todas as apostilas <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* SIMULADOS */}
      {sims.length > 0 && (
        <section className="py-20 bg-slate-950 text-white relative overflow-hidden" data-testid="simulados-section">
          <div className="absolute inset-0 bg-grid-dark opacity-40"></div>
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-8 items-end mb-10">
              <div className="lg:col-span-7">
                <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-400 mb-4 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Hall de simulados</div>
                <h2 className="font-display text-3xl lg:text-4xl font-black tracking-tight leading-[1.1]">Estude com a apostila. Teste com o simulado.</h2>
                <p className="text-slate-300 mt-4 max-w-xl leading-relaxed">Questões de várias disciplinas com cronômetro, gabarito comentado, desempenho por matéria e ranking entre alunos.</p>
              </div>
              <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs font-mono uppercase tracking-wider text-slate-300">
                {[[ListChecks, "Gabarito comentado"], [Timer, "Cronômetro real"], [BarChart3, "Análise por matéria"], [Trophy, "Ranking"]].map(([I, t]) => (
                  <div key={t} className="flex items-center gap-2 border border-white/10 px-3 py-2.5"><I className="h-4 w-4 text-blue-400" aria-hidden="true" /> {t}</div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {sims.map((x) => <SimuladoCard key={x.id} s={x} testid={`home-simulado-${x.id}`} />)}
            </div>
            <div className="mt-10 text-center">
              <Link to="/simulados" className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-8 py-4 transition-colors rounded-md" data-testid="home-simulados-cta">Ver todos os simulados <ArrowRight className="h-5 w-5" /></Link>
            </div>
          </div>
        </section>
      )}

      {/* HOW IT WORKS */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-16">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800 mb-4 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Como funciona</div>
            <h2 className="font-display text-3xl lg:text-4xl font-black tracking-tight text-slate-900">3 passos para começar a estudar agora.</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { n: "01", title: "Escolha sua apostila", desc: "Navegue pelo catálogo, escolha o concurso desejado e leia o sumário completo do material." },
              { n: "02", title: "Pagamento via PIX ou cartão", desc: "Pagamento 100% seguro pelo Mercado Pago. PIX confirma em segundos, cartão em até 24h." },
              { n: "03", title: "Receba e estude", desc: "Após confirmação, sua apostila é liberada na área 'Meus Pedidos' para download em PDF." },
            ].map((s, i) => (
              <div key={i} className="relative border-t-2 border-slate-900 pt-6" data-testid={`step-${i}`}>
                <div className="font-mono font-bold text-sm tracking-[0.2em] text-blue-800 mb-4">PASSO {s.n}</div>
                <h3 className="font-display font-bold text-xl text-slate-900 mb-2">{s.title}</h3>
                <p className="text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DEPOIMENTOS (avaliações reais de compradores) */}
      {reviews.length > 0 && (
        <section className="py-20 bg-slate-50 border-y border-slate-200" data-testid="testimonials-section">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-14">
              <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800 mb-4 flex items-center gap-3"><span className="h-px w-8 bg-blue-700"></span> Quem estudou recomenda</div>
              <h2 className="font-display text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900">O que dizem os alunos.</h2>
              <p className="text-slate-600 mt-3">Avaliações escritas por quem comprou e estudou com nossos materiais.</p>
            </div>
            <div className={`grid grid-cols-1 gap-6 ${reviews.length >= 3 ? "md:grid-cols-3" : reviews.length === 2 ? "md:grid-cols-2 max-w-4xl" : "max-w-xl"}`}>
              {reviews.map((t, i) => (
                <figure key={i} className="bg-white border border-slate-200 border-t-2 border-t-blue-700 p-8 rounded-md flex flex-col" data-testid={`testimonial-${i}`}>
                  <Quote className="h-6 w-6 text-blue-600 mb-4" aria-hidden="true" />
                  <blockquote className="text-slate-700 leading-relaxed mb-6 flex-1">{t.comment}</blockquote>
                  <figcaption className="border-t border-slate-200 pt-4">
                    <div className="font-display font-bold text-slate-900 flex items-center gap-2">{t.name} <BadgeCheck className="h-4 w-4 text-emerald-600" aria-label="Comprador verificado" /></div>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-1">{t.concurso}{t.concurso ? " · " : ""}{t.rating}/5</div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* GUARANTEE */}
      <section className="py-16 bg-white" data-testid="guarantee-section">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="border border-emerald-200 bg-emerald-50/60 p-8 sm:p-10 flex flex-col sm:flex-row items-start gap-6">
            <div className="h-16 w-16 bg-emerald-600 grid place-items-center shrink-0"><RotateCcw className="h-8 w-8 text-white" aria-hidden="true" /></div>
            <div>
              <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-emerald-700 mb-2">Garantia incondicional</div>
              <h2 className="font-display text-2xl lg:text-3xl font-black tracking-tight text-slate-900">7 dias para decidir, sem risco.</h2>
              <p className="text-slate-700 mt-3 leading-relaxed max-w-2xl">Se a apostila não atender suas expectativas, devolvemos o valor pago em até 7 dias após a compra, conforme o Código de Defesa do Consumidor. Sem burocracia.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-20 bg-slate-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-40"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8">
            <h2 className="font-display text-3xl lg:text-5xl font-black tracking-tight leading-[1.05]">Pronto para sua aprovação?</h2>
            <p className="text-lg text-slate-300 mt-5 max-w-2xl leading-relaxed">Comece hoje com o material certo. Acesso imediato após a confirmação do pagamento.</p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 mt-8 text-xs font-mono uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Pagamento seguro</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Acesso vitalício</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Garantia 7 dias</span>
            </div>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Link to="/apostilas" className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-10 py-5 transition-colors rounded-md" data-testid="final-cta">
              Escolher minha apostila <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      <QuickFaq />
    </div>
  );
}
