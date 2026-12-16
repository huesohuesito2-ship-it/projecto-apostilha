import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api, brl } from "@/lib/api";
import { ShieldCheck, FileText, Lock, Award, ArrowRight, CheckCircle2, BookOpen, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { CoverArt } from "@/components/CoverArt";

export default function LandingPage() {
  const { user } = useAuth();
  const [apostilas, setApostilas] = useState([]);
  const [others, setOthers] = useState([]);
  const [orgs, setOrgs] = useState([]);

  useEffect(() => {
    // Featured for the top section
    api.get("/apostilas", { params: { featured: true } })
      .then((r) => {
        if (r.data.length > 0) setApostilas(r.data.slice(0, 6));
        else api.get("/apostilas").then((r2) => setApostilas(r2.data.slice(0, 6))).catch(() => {});
      })
      .catch(() => {});
    // All apostilas — used to pick non-featured ones for "Outros concursos"
    api.get("/apostilas").then((r) => setOthers(r.data)).catch(() => {});
    api.get("/organizations").then((r) => setOrgs(r.data)).catch(() => {});
  }, []);

  // 8 non-featured apostilas, deduplicated by id and excluding the ones already shown above
  const featuredIds = new Set(apostilas.map((a) => a.id));
  const otherApostilas = others.filter((a) => !featuredIds.has(a.id) && !a.is_featured).slice(0, 8);

  return (
    <div data-testid="landing-page">
      {/* HERO */}
      <section className="relative bg-slate-900 text-white overflow-hidden" data-testid="hero-section">
        <div className="absolute inset-0 bg-grid-dark opacity-60"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-800/80"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 fade-up">
              <div className="inline-flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 px-3 py-1 mb-6">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-mono uppercase tracking-[0.2em] text-amber-300">Edição 2026 atualizada</span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl font-black tracking-tighter leading-[0.95] text-white">
                Sua aprovação<br />
                <span className="text-amber-400">começa</span> com o<br />
                material certo.
              </h1>
              <p className="text-lg text-slate-300 mt-8 max-w-xl leading-relaxed">
                Apostilas premium em PDF para os principais concursos do Brasil — PM-GO, PF, INSS, PRF e mais. Material organizado por banca, com teoria, questões comentadas e simulados.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 mt-10">
                <Link to="/apostilas" data-testid="hero-cta-catalog" className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-8 py-4 inline-flex items-center justify-center gap-2 transition-colors">
                  Ver apostilas <ArrowRight className="h-5 w-5" />
                </Link>
                {!user && (
                  <Link to="/cadastro" data-testid="hero-cta-register" className="border border-white/30 hover:bg-white/10 text-white font-bold px-8 py-4 inline-flex items-center justify-center transition-colors">
                    Criar conta grátis
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-3 gap-6 mt-12 pt-10 border-t border-white/10 max-w-xl">
                <div data-testid="stat-students">
                  <div className="font-display text-3xl font-black text-white">+12k</div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Alunos ativos</div>
                </div>
                <div data-testid="stat-approvals">
                  <div className="font-display text-3xl font-black text-amber-400">+35 Mil</div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Aprovações</div>
                </div>
                <div data-testid="stat-rating">
                  <div className="font-display text-3xl font-black text-emerald-400">4.9★</div>
                  <div className="text-xs uppercase tracking-wider text-slate-400 font-mono mt-1">Avaliação média</div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5 relative">
              <div className="relative aspect-[4/5] bg-gradient-to-br from-slate-800 to-slate-700 border border-white/10 overflow-hidden">
                <img
                  src="https://images.pexels.com/photos/6549588/pexels-photo-6549588.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
                  alt="Estudante focado"
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
                <div className="absolute bottom-6 left-6 right-6">
                  <div className="bg-white text-slate-900 px-4 py-3">
                    <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">Aluno aprovado</div>
                    <div className="font-display font-bold text-lg">Carlos M. — PM-GO 2024</div>
                    <div className="text-xs text-slate-600 mt-1">"Estudei 6 meses só com a apostila. Aprovado em 1ª chamada."</div>
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-6 -left-6 bg-amber-400 text-slate-900 px-5 py-3 font-display font-black hidden lg:block" data-testid="hero-badge">
                <div className="text-2xl leading-none">PDF</div>
                <div className="text-[10px] font-mono uppercase tracking-[0.15em]">Acesso imediato</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <section className="bg-slate-900 border-y border-white/10 overflow-hidden">
        <div className="flex animate-marquee py-4">
          {[...orgs, ...orgs, ...orgs, ...orgs].slice(0, 30).map((o, i) => (
            <div key={i} className="flex items-center gap-3 mx-8 whitespace-nowrap">
              <span className="text-amber-400 font-mono text-xs">●</span>
              <span className="text-slate-300 font-display font-bold uppercase tracking-wider text-sm">{o.organization}</span>
              <span className="text-slate-500 font-mono text-xs">{o.count} apostilas</span>
            </div>
          ))}
        </div>
      </section>

      {/* TRUST BADGES */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { icon: ShieldCheck, title: "Conteúdo verificado", desc: "Revisado por aprovados em concurso" },
              { icon: Lock, title: "Pagamento seguro", desc: "PIX e cartão via Mercado Pago" },
              { icon: FileText, title: "Acesso vitalício", desc: "Baixe quantas vezes quiser" },
              { icon: Award, title: "Garantia 7 dias", desc: "Satisfação ou seu dinheiro de volta" },
            ].map((b, i) => (
              <div key={i} className="flex flex-col items-start gap-3" data-testid={`trust-badge-${i}`}>
                <div className="h-12 w-12 bg-slate-900 grid place-items-center">
                  <b.icon className="h-6 w-6 text-amber-400" />
                </div>
                <div>
                  <div className="font-display font-bold text-slate-900">{b.title}</div>
                  <div className="text-sm text-slate-600 mt-1">{b.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED APOSTILAS */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-12">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-600 mb-3 flex items-center gap-2">
                <span>★</span> Destaques da semana
              </div>
              <h2 className="font-display text-3xl lg:text-5xl font-black tracking-tighter text-slate-900">As apostilas mais procuradas do momento.</h2>
            </div>
            <Link to="/apostilas" className="text-sm font-bold text-slate-900 hover:text-amber-600 inline-flex items-center gap-1" data-testid="see-all-link">
              Ver todas <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {apostilas.map((a) => (
              <Link to={`/apostilas/${a.id}`} key={a.id} className="group bg-white border border-slate-200 lift" data-testid={`apostila-card-${a.id}`}>
                <div className="aspect-[3/2] bg-slate-900 relative overflow-hidden">
                  {a.cover_url ? (
                    <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
                  ) : (
                    <CoverArt apostila={a} />
                  )}
                  {a.is_featured && (
                    <div className="absolute top-3 right-3 bg-amber-400 text-slate-900 text-[10px] font-mono uppercase tracking-[0.15em] font-bold px-2 py-1 inline-flex items-center gap-1 shadow" data-testid={`featured-badge-${a.id}`}>
                      <span>★</span> Destaque
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">{a.role_target} · {a.pages} páginas</div>
                  <h3 className="font-display font-bold text-slate-900 leading-tight group-hover:text-amber-600 transition-colors line-clamp-2 min-h-[3rem]">{a.title}</h3>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">À vista</div>
                      <div className="font-display font-black text-2xl text-slate-900">{brl(a.price)}</div>
                    </div>
                    <div className="bg-slate-900 group-hover:bg-amber-400 group-hover:text-slate-900 text-white px-4 py-2 text-sm font-bold transition-colors">
                      Ver detalhes
                    </div>
                  </div>
                </div>
              </Link>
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
                <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-600 mb-3">Outros concursos</div>
                <h2 className="font-display text-3xl lg:text-5xl font-black tracking-tighter text-slate-900">Tem para todo perfil de aprovação.</h2>
                <p className="text-slate-600 mt-3 max-w-2xl">Materiais para os principais concursos federais, estaduais e municipais — todos com edição 2026 e acesso vitalício.</p>
              </div>
              <Link to="/apostilas" className="text-sm font-bold text-slate-900 hover:text-amber-600 inline-flex items-center gap-1" data-testid="see-all-others-link">
                Ver catálogo completo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {otherApostilas.map((a) => (
                <Link to={`/apostilas/${a.id}`} key={a.id} className="group bg-white border border-slate-200 hover:border-slate-900 transition-colors" data-testid={`other-apostila-card-${a.id}`}>
                  <div className="aspect-[3/4] bg-slate-900 relative overflow-hidden">
                    {a.cover_url ? (
                      <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
                    ) : (
                      <CoverArt apostila={a} />
                    )}
                  </div>
                  <div className="p-4">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-1.5">{a.role_target} · {a.pages || "—"}p</div>
                    <h3 className="font-display font-bold text-slate-900 text-sm leading-tight group-hover:text-amber-600 transition-colors line-clamp-2 min-h-[2.5rem]">{a.title}</h3>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="font-display font-black text-lg text-slate-900">{brl(a.price)}</div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 group-hover:text-amber-600 transition-colors">Ver →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link to="/apostilas" className="inline-flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-bold px-8 py-4 transition-colors" data-testid="other-cta-catalog">
                Ver todas as apostilas <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* HOW IT WORKS */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-16">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Como funciona</div>
            <h2 className="font-display text-3xl lg:text-5xl font-black tracking-tighter text-slate-900">3 passos para começar a estudar agora.</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { n: "01", title: "Escolha sua apostila", desc: "Navegue pelo catálogo, escolha o concurso desejado e leia o sumário completo do material." },
              { n: "02", title: "Pagamento via PIX ou cartão", desc: "Pagamento 100% seguro pelo Mercado Pago. PIX confirma em segundos, cartão em até 24h." },
              { n: "03", title: "Receba e estude", desc: "Após confirmação, sua apostila é liberada na área 'Meus Pedidos' para download em PDF." },
            ].map((s, i) => (
              <div key={i} className="relative" data-testid={`step-${i}`}>
                <div className="font-display font-black text-7xl text-amber-400 leading-none mb-4">{s.n}</div>
                <h3 className="font-display font-bold text-2xl text-slate-900 mb-2">{s.title}</h3>
                <p className="text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-20 bg-slate-50 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-16">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Quem aprovou recomenda</div>
            <h2 className="font-display text-3xl lg:text-5xl font-black tracking-tighter text-slate-900">Mais de 35 Mil aprovações desde 2021.</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { name: "Aline R.", role: "INSS — Téc. Seguro Social", text: "Material direto ao ponto. Estudei 4 horas por dia e fui aprovada na primeira tentativa." },
              { name: "Marcos T.", role: "PM-GO — Soldado", text: "A organização da apostila por bancas faz toda a diferença. Recomendo demais." },
              { name: "Juliana S.", role: "PRF — Policial", text: "Investimento que valeu cada centavo. Conteúdo atualizado e questões inéditas." },
            ].map((t, i) => (
              <div key={i} className="bg-white border border-slate-200 p-8" data-testid={`testimonial-${i}`}>
                <div className="text-amber-400 mb-4">★★★★★</div>
                <p className="text-slate-700 leading-relaxed mb-6">"{t.text}"</p>
                <div className="border-t border-slate-200 pt-4">
                  <div className="font-display font-bold text-slate-900">{t.name}</div>
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-1">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-24 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-40"></div>
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-display text-4xl lg:text-6xl font-black tracking-tighter">Pronto para sua aprovação?</h2>
          <p className="text-lg text-slate-300 mt-6 max-w-2xl mx-auto">Comece hoje mesmo com o material certo. Acesso imediato após confirmação do pagamento.</p>
          <Link to="/apostilas" className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-10 py-5 mt-10 transition-colors" data-testid="final-cta">
            Escolher minha apostila <ArrowRight className="h-5 w-5" />
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-6 mt-8 text-xs font-mono uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Pagamento seguro</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Acesso vitalício</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Garantia 7 dias</span>
          </div>
        </div>
      </section>
    </div>
  );
}
