import { useEffect, useState } from "react";
import { BalanceToggle } from "@/components/wallet/BalanceToggle";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api, API, brl, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { StarRating } from "@/components/StarRating";
import {
  BookOpen, CheckCircle2, ShieldCheck, Lock, FileText, Loader2, ArrowLeft, Tag, X,
  MessageSquare, Briefcase, Users, GraduationCap, Calendar, Clock, Award, FileCheck2,
  Sparkles, RefreshCw, ScrollText, Mail, Download
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { ProductBadge } from "@/components/ProductBadge";
import { PriceTag } from "@/components/PriceTag";
import { ApostilaCard } from "@/components/ApostilaCard";
import { apostilaPath } from "@/lib/catalog";

const STATUS_COLORS = {
  "Edital publicado": "bg-emerald-500 text-white",
  "Inscrições abertas": "bg-emerald-500 text-white",
  "Previsto 2026": "bg-blue-700 text-white",
  "Aplicada": "bg-slate-200 text-slate-700",
  "A definir": "bg-slate-200 text-slate-700",
};

const hasVal = (v) => {
  const t = String(v ?? "").trim();
  return t !== "" && !/^[—–-]+$/.test(t) && !/definir|divulgar/i.test(t);
};

export default function ApostilaDetailPage() {
  const { id: routeId, org, role } = useParams();
  const [id, setId] = useState(routeId || null);
  const [related, setRelated] = useState([]);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [apostila, setApostila] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [useBalance, setUseBalance] = useState(false);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [myReviewRating, setMyReviewRating] = useState(0);
  const [myReviewComment, setMyReviewComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  useEffect(() => {
    setLoading(true);
    setApostila(null);
    setError("");
    const url = org ? `/apostilas/by-path/${org}/${role}` : `/apostilas/${routeId}`;
    api.get(url)
      .then((r) => { setApostila(r.data); setId(r.data.id); })
      .catch(() => setError("Apostila não encontrada"))
      .finally(() => setLoading(false));
  }, [routeId, org, role]);

  useEffect(() => {
    document.body.classList.add("has-buy-bar");
    return () => document.body.classList.remove("has-buy-bar");
  }, []);

  useEffect(() => {
    if (!id) return;
    api.get(`/apostilas/${id}/reviews`).then((r) => setReviews(r.data)).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!apostila) return;
    api.get("/apostilas").then((r) => {
      const others = r.data.filter((x) => x.id !== apostila.id);
      const same = others.filter((x) => x.organization === apostila.organization);
      setRelated([...same, ...others.filter((x) => x.organization !== apostila.organization)].slice(0, 3));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apostila?.id]);

  useEffect(() => {
    if (!user || !id) { setCanReview(false); return; }
    api.get("/orders").then((r) => {
      setCanReview(r.data.some(o => o.apostila_id === id && o.status === "approved"));
    }).catch(() => {});
  }, [user, id]);

  const applyCoupon = async () => {
    setCouponError("");
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    try {
      const { data } = await api.post("/coupons/validate", { code: couponCode.trim().toUpperCase(), apostila_id: id });
      setCoupon(data);
    } catch (e) {
      setCouponError(formatApiError(e.response?.data?.detail) || "Cupom inválido");
      setCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => { setCoupon(null); setCouponCode(""); setCouponError(""); };

  const buy = async () => {
    setError("");
    if (!user) { navigate(`/login?redirect=${encodeURIComponent(apostilaPath(apostila))}`); return; }
    setCreating(true);
    try {
      const body = { apostila_id: id, payment_method: paymentMethod, use_balance: useBalance };
      if (coupon) body.coupon_code = coupon.code;
      const { data } = await api.post("/orders", body);
      if (data.mp_error) {
        setError(`Não foi possível processar agora: ${data.mp_error}`);
        setCreating(false);
        return;
      }
      if (paymentMethod === "card" && data.checkout_url && data.status === "pending") {
        window.location.href = data.checkout_url;
        return;
      }
      navigate(`/pagamento/${data.id}`);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      setCreating(false);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewMsg("");
    if (myReviewRating < 1) { setReviewMsg("Escolha uma nota"); return; }
    try {
      await api.post(`/apostilas/${id}/reviews`, { rating: myReviewRating, comment: myReviewComment });
      setReviewMsg("✓ Avaliação enviada!");
      const r = await api.get(`/apostilas/${id}/reviews`);
      setReviews(r.data);
      const a = await api.get(`/apostilas/${id}`);
      setApostila(a.data);
      setMyReviewComment(""); setMyReviewRating(0);
    } catch (e) {
      setReviewMsg(formatApiError(e.response?.data?.detail) || e.message);
    }
  };

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (!apostila) return <div className="min-h-screen grid place-items-center text-slate-500">Apostila não encontrada.</div>;

  const finalPrice = coupon ? coupon.final_price : apostila.price;
  const statusBadgeCls = STATUS_COLORS[apostila.edital_status] || STATUS_COLORS["A definir"];

  return (
    <div className="bg-white min-h-screen pb-20 lg:pb-0" data-testid="apostila-detail">
      {/* ── HERO with concurso info bar ───────────────────────────── */}
      <div className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <nav aria-label="Navegação" className="text-sm text-slate-300 flex flex-wrap items-center gap-1.5" data-testid="breadcrumb">
            <Link to="/" className="hover:text-blue-400">Início</Link><span aria-hidden="true">/</span>
            <Link to="/apostilas" className="hover:text-blue-400" data-testid="back-link">Apostilas</Link><span aria-hidden="true">/</span>
            <span className="text-white">{apostila.organization}{apostila.role_target ? ` · ${apostila.role_target}` : ""}</span>
          </nav>
        </div>

        {/* Hero info bar */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <span className="bg-blue-700 text-white text-xs font-mono uppercase tracking-[0.2em] font-bold px-3 py-1.5 rounded-md">
              {apostila.organization}
            </span>
            {apostila.edital_status && !/definir|divulgar/i.test(apostila.edital_status) && (
              <span className={`text-xs font-mono uppercase tracking-[0.15em] font-bold px-3 py-1.5 ${statusBadgeCls}`} data-testid="edital-status">
                {apostila.edital_status}
              </span>
            )}
            <ProductBadge badge={apostila.badge} className="!px-3 !py-1.5 !text-xs" testid="detail-badge" />
            {hasVal(apostila.banca) && (
              <span className="text-xs font-mono uppercase tracking-[0.15em] font-bold px-3 py-1.5 bg-white/10 text-white rounded-md">
                Banca: {apostila.banca}
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black tracking-tighter text-white" data-testid="apostila-title">
            {apostila.title}
          </h1>
          {apostila.subtitle && <p className="text-base sm:text-lg text-slate-300 mt-3 max-w-3xl">{apostila.subtitle}</p>}
          <div className="mt-4">
            <StarRating value={apostila.rating_avg} count={apostila.rating_count} size="md" />
          </div>
        </div>

        {/* Stats bar */}
        {(() => {
          const stats = [
            apostila.salary ? { icon: Briefcase, label: "Salário inicial", value: brl(apostila.salary), highlight: true } : null,
            apostila.vacancies ? { icon: Users, label: "Vagas previstas", value: apostila.vacancies.toLocaleString("pt-BR") } : null,
            hasVal(apostila.education_level) ? { icon: GraduationCap, label: "Escolaridade", value: apostila.education_level } : null,
            apostila.prova_date && !/definir|divulgar/i.test(apostila.prova_date) ? { icon: Calendar, label: "Prova prevista", value: apostila.prova_date } : null,
          ].filter(Boolean);
          if (!stats.length) return null;
          return (
            <div className="border-t border-white/10">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5">
                {stats.map((x) => <StatItem key={x.label} {...x} />)}
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── Body ──────────────────────────────────────────────── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">

          {/* LEFT: cover + buy box (sticky) */}
          <aside className="lg:col-span-5">
            <div className="lg:h-full space-y-4">
              <div className="aspect-[3/4] bg-slate-900 relative overflow-hidden border border-slate-200">
                {apostila.cover_url ? (
                  <img src={`${process.env.REACT_APP_BACKEND_URL}${apostila.cover_url}`} alt={apostila.title} className="w-full h-full object-cover" />
                ) : (
                  <CoverArt apostila={apostila} year={apostila.last_update?.match(/\d{4}/)?.[0] || "2026"} />
                )}
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2">
                  {apostila.last_update ? (
                    <span className="bg-white/95 text-slate-900 text-xs font-mono uppercase tracking-[0.12em] font-bold px-2 py-1 rounded-md">
                      Atualizado · {apostila.last_update}
                    </span>
                  ) : <span />}
                  {apostila.is_featured && (
                    <span className="bg-blue-700 text-white text-xs font-mono uppercase tracking-[0.15em] font-bold px-2 py-1 inline-flex items-center gap-1 rounded-md">
                      <Sparkles className="h-3 w-3" /> Destaque
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2" style={{ gridTemplateColumns: `repeat(${1 + (apostila.pages ? 1 : 0) + (apostila.workload_hours ? 1 : 0)}, minmax(0, 1fr))` }}>
                {apostila.pages ? <SmallStat icon={FileText} label="Páginas" value={apostila.pages} /> : null}
                {apostila.workload_hours ? <SmallStat icon={Clock} label="Estudo" value={`${apostila.workload_hours}h`} /> : null}
                <SmallStat icon={Lock} label="Acesso" value="Vitalício" />
              </div>

              {/* Buy box */}
              <div className="bg-slate-50 border border-slate-200 p-6 lg:sticky lg:top-24">
                <div className="flex items-end justify-between mb-5">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-500">Valor único · Acesso vitalício</div>
                    {coupon ? (
                      <>
                        <div className="text-sm text-slate-400 line-through">{brl(apostila.price)}</div>
                        <div className="font-display font-black text-4xl text-emerald-600 mt-1" data-testid="apostila-price-discounted">{brl(finalPrice)}</div>
                        <div className="text-xs text-emerald-700 font-bold mt-1">Economia de {brl(coupon.discount_amount)}</div>
                      </>
                    ) : (
                      <>
                        <div className="mt-1" data-testid="apostila-price"><PriceTag a={apostila} size="lg" testid="apostila-price-tag" /></div>
                        <div className="text-xs text-slate-500 mt-1">ou parcele no cartão (condições do Mercado Pago)</div>
                      </>
                    )}
                  </div>
                  <div className="bg-emerald-100 text-emerald-700 text-xs font-mono uppercase tracking-wider font-bold px-2 py-1 border border-emerald-200 rounded-md">PDF · 2026</div>
                </div>

                {/* Coupon */}
                <div className="mb-5">
                  <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Cupom de desconto</div>
                  {coupon ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 px-3 py-2" data-testid="coupon-applied">
                      <div className="flex items-center gap-2"><Tag className="h-4 w-4 text-emerald-700" aria-hidden="true" /><span className="font-bold text-emerald-800 font-mono text-sm">{coupon.code}</span><span className="text-xs text-emerald-700">−{coupon.discount_type === "percent" ? `${coupon.discount_value}%` : brl(coupon.discount_value)}</span></div>
                      <button onClick={removeCoupon} className="text-emerald-700 hover:text-emerald-900" aria-label="Remover cupom" data-testid="coupon-remove"><X className="h-4 w-4" /></button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex gap-2">
                        <input type="text" placeholder="Digite seu cupom" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="flex-1 min-w-0 px-3 py-2 border border-slate-300 focus:border-blue-600 focus:outline-none text-sm font-mono uppercase rounded-md" data-testid="coupon-input" />
                        <button onClick={applyCoupon} disabled={couponLoading || !couponCode} className="shrink-0 bg-slate-900 hover:bg-black disabled:opacity-50 text-white font-bold px-4 py-2 text-xs uppercase tracking-wider transition-colors rounded-md" data-testid="coupon-apply">
                          {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
                        </button>
                      </div>
                      {couponError && <div className="text-xs text-red-600 mt-1" data-testid="coupon-error">{couponError}</div>}
                    </div>
                  )}
                </div>

                <BalanceToggle price={finalPrice} useBalance={useBalance} setUseBalance={setUseBalance} />

                <div className="space-y-3 mb-5">
                  <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500">Forma de pagamento</div>
                  <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Forma de pagamento">
                    <button onClick={() => setPaymentMethod("pix")} aria-checked={paymentMethod === "pix"} role="radio" className={`p-4 border text-left transition-colors ${paymentMethod === "pix" ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700" : "border-slate-200 bg-white/50 hover:border-slate-400"} rounded-md`} data-testid="payment-method-pix">
                      <div className="font-display font-bold text-slate-900">PIX</div>
                      <div className="text-xs text-slate-500 mt-1">Liberação imediata</div>
                    </button>
                    <button onClick={() => setPaymentMethod("card")} aria-checked={paymentMethod === "card"} role="radio" className={`p-4 border text-left transition-colors ${paymentMethod === "card" ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700" : "border-slate-200 bg-white/50 hover:border-slate-400"} rounded-md`} data-testid="payment-method-card">
                      <div className="font-display font-bold text-slate-900">Cartão</div>
                      <div className="text-xs text-slate-500 mt-1">Parcele no cartão</div>
                    </button>
                  </div>
                </div>

                {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mb-4" data-testid="purchase-error">{error}</div>}

                <button onClick={buy} disabled={creating} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-blue-600 rounded-md" data-testid="buy-button">
                  {creating ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Processando...</> : `Comprar agora · ${brl(finalPrice)}`}
                </button>
                <p className="mt-3 text-xs text-slate-600 text-center" data-testid="purchase-terms-note">Ao comprar, você concorda com os <Link to="/termos" target="_blank" rel="noreferrer" className="font-bold underline" data-testid="purchase-terms-link">Termos de uso</Link>. Garantia de 7 dias.</p>
                <div className="flex items-center justify-center gap-4 mt-4 text-xs font-mono uppercase tracking-wider text-slate-500"><span className="flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" /> Pagamento seguro</span><span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3" aria-hidden="true" /> Mercado Pago</span></div>
              </div>

              {/* Garantia */}
              <div className="bg-emerald-50 border border-emerald-200 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-display font-bold text-emerald-900">Garantia de 7 dias</div>
                    <p className="text-xs text-emerald-800 mt-1 leading-relaxed">Não gostou? Devolvemos 100% do valor pago, sem perguntas, em até 7 dias após a compra. Risco zero.</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* RIGHT: rich content */}
          <div className="lg:col-span-7 space-y-12">

            {/* Sobre o concurso */}
            <section data-testid="about-concurso">
              <SectionLabel>Sobre o concurso</SectionLabel>
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-4">
                Por que estudar para {apostila.organization}?
              </h2>
              <p className="text-slate-700 leading-relaxed text-base">{apostila.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                {hasVal(apostila.role_target) && <ConcursoFact label="Cargo" value={apostila.role_target} />}
                {hasVal(apostila.banca) && <ConcursoFact label="Banca organizadora" value={apostila.banca} />}
                {apostila.edital_status && !/definir|divulgar/i.test(apostila.edital_status) && <ConcursoFact label="Status do edital" value={apostila.edital_status} />}
                {apostila.prova_date && !/definir|divulgar/i.test(apostila.prova_date) && <ConcursoFact label="Data prevista da prova" value={apostila.prova_date} />}
              </div>
            </section>

            {/* Edital gratuito */}
            {apostila.editais?.length > 0 && (
              <section className="border border-blue-200 bg-blue-50 p-6 space-y-5" data-testid="edital-section">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 bg-blue-700 text-white grid place-items-center shrink-0"><ScrollText className="h-6 w-6" aria-hidden="true" /></div>
                  <div>
                    <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-800 font-bold">Edital do concurso · Grátis</div>
                    <h2 className="font-display text-xl font-black text-slate-900 mt-1">{apostila.editais.length > 1 ? "Editais" : "Edital"} {apostila.organization}{apostila.role_target ? ` · ${apostila.role_target}` : ""}</h2>
                    <p className="text-sm text-slate-600 mt-1">Leia {apostila.editais.length > 1 ? "os editais completos" : "o edital completo"} agora, sem precisar comprar.</p>
                  </div>
                </div>
                <ul className="space-y-3">
                  {apostila.editais.map((ed) => (
                    <li key={ed.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-blue-200 p-4" data-testid={`edital-item-${ed.id}`}>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 break-words" data-testid="edital-title">{ed.name}</div>
                        <div className="text-xs font-mono text-slate-500">PDF{ed.size ? ` · ${ed.size >= 1024 * 1024 ? `${(ed.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(ed.size / 1024))} KB`}` : ""}</div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <a href={`${API}${ed.url}`} target="_blank" rel="noreferrer" className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-5 py-3 text-sm inline-flex items-center gap-2 transition-colors rounded-md" data-testid="edital-view">
                          <FileText className="h-4 w-4" aria-hidden="true" /> Ler edital
                        </a>
                        <a href={`${API}${ed.url}`} download={ed.filename || "edital.pdf"} className="bg-white border border-blue-300 hover:bg-blue-100 text-blue-900 font-bold px-4 py-3 text-sm inline-flex items-center gap-2 transition-colors rounded-md" data-testid="edital-download">
                          <Download className="h-4 w-4" aria-hidden="true" /> Baixar
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Diferenciais */}
            {apostila.differentials?.length > 0 && (
              <section data-testid="differentials">
                <SectionLabel>Por que essa apostila</SectionLabel>
                <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">
                  O que você ganha comprando aqui
                </h2>
                <ul className="space-y-3">
                  {apostila.differentials.map((d, i) => (
                    <li key={i} className="flex items-start gap-3" data-testid={`differential-${i}`}>
                      <div className="h-6 w-6 bg-blue-700 grid place-items-center shrink-0 mt-0.5">
                        <CheckCircle2 className="h-4 w-4 text-white" aria-hidden="true" />
                      </div>
                      <span className="text-slate-800 leading-relaxed">{d}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Conteúdo programático */}
            {apostila.summary?.length > 0 && (
              <section data-testid="content">
                <SectionLabel>Conteúdo programático</SectionLabel>
                <div className="flex flex-wrap items-end justify-between gap-3 mt-2 mb-6">
                  <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                    O que você vai estudar
                  </h2>
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500">
                    {(apostila.modules_count || apostila.summary.length)} {(apostila.modules_count || apostila.summary.length) === 1 ? "módulo" : "módulos"}{apostila.pages ? ` · ${apostila.pages} ${apostila.pages === 1 ? "página" : "páginas"}` : ""}
                  </div>
                </div>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {apostila.summary.map((s, i) => (
                    <li key={i} className="flex items-start gap-3 bg-slate-50 border border-slate-200 p-4" data-testid={`summary-${i}`}>
                      <span className="font-mono text-xs font-bold text-blue-700 mt-0.5 shrink-0">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="text-sm text-slate-800 font-medium leading-snug">{s}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Bônus */}
            {apostila.bonus_items?.length > 0 && (
              <section data-testid="bonuses">
                <SectionLabel>Bônus inclusos</SectionLabel>
                <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">
                  Tudo isso vai junto, sem custo extra
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {apostila.bonus_items.map((b, i) => (
                    <div key={i} className="bg-blue-50 border border-blue-200 p-4 flex items-start gap-3" data-testid={`bonus-${i}`}>
                      <Award className="h-5 w-5 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="text-sm text-blue-900 font-medium leading-relaxed">{b}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Como funciona */}
            <section data-testid="how-it-works">
              <SectionLabel>Como funciona</SectionLabel>
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">
                Do clique ao primeiro estudo em 3 passos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Step n="01" icon={FileCheck2} title="Compra rápida" desc="Pague via PIX ou cartão pelo Mercado Pago. Liberação automática imediata." />
                <Step n="02" icon={Download} title="Acesse online" desc="Leia no nosso visualizador embutido ou baixe o PDF com sua marca d'água." />
                <Step n="03" icon={RefreshCw} title="Estude tranquilo" desc="Atualizações até a prova, suporte por e-mail e acesso vitalício." />
              </div>
            </section>

            {/* FAQ específica */}
            <section data-testid="apostila-faq">
              <SectionLabel>Perguntas frequentes</SectionLabel>
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">
                Antes de comprar, leia
              </h2>
              <div className="space-y-3">
                <FAQItem
                  q="O conteúdo está atualizado para o edital atual?"
                  a={`Sim. A apostila foi revisada e está alinhada ao último edital de ${apostila.organization} (atualização de ${apostila.last_update || "Janeiro/2026"}). Caso saia um novo edital antes da prova, você recebe a atualização gratuitamente.`}
                />
                <FAQItem
                  q="Por quanto tempo posso acessar?"
                  a="O acesso é vitalício — você compra uma vez e usa para sempre, mesmo que não passe na primeira tentativa."
                />
                <FAQItem
                  q="Vou receber um arquivo só ou vários PDFs?"
                  a="Você recebe a apostila completa em um único PDF organizado por módulos, com índice clicável e marca d'água personalizada com seu nome."
                />
                <FAQItem
                  q="E se eu não gostar?"
                  a="Devolução de 100% do valor em até 7 dias. Basta enviar um e-mail e processamos o reembolso, sem perguntas."
                />
                <FAQItem
                  q="Posso imprimir?"
                  a="Sim, você pode imprimir para uso pessoal. A marca d'água com seu e-mail aparece em cada página para sua segurança e pra evitar pirataria."
                />
              </div>
            </section>

            {related.length > 0 && (
              <section data-testid="related-apostilas">
                <SectionLabel>Veja também</SectionLabel>
                <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">Outras apostilas para você</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {related.slice(0, 2).map((r) => <ApostilaCard key={r.id} a={r} testid={`related-card-${r.id}`} />)}
                </div>
              </section>
            )}

            {/* CTA secundário */}
            <section className="bg-slate-900 text-white p-6 sm:p-8 -mx-4 sm:mx-0 sm:border sm:border-slate-900" data-testid="secondary-cta">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400">Pronto para começar?</div>
                  <h3 className="font-display text-xl sm:text-2xl font-black tracking-tight mt-1">
                    {apostila.title}
                  </h3>
                  <p className="text-sm text-slate-300 mt-2">
                    Acesso vitalício · Garantia de 7 dias · Atualizações gratuitas
                  </p>
                </div>
                <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 inline-flex items-center gap-2 transition-colors whitespace-nowrap rounded-md" data-testid="scroll-to-buy">
                  Quero minha apostila · {brl(finalPrice)}
                </a>
              </div>
            </section>
          </div>
        </div>

        {/* REVIEWS */}
        <div className={`border-t border-slate-200 ${reviews.length === 0 && !canReview ? "mt-8 pt-6" : "mt-16 pt-12"}`} data-testid="reviews-section">
          <div className={`flex flex-col md:flex-row md:items-center md:justify-between gap-3 ${reviews.length === 0 && !canReview ? "mb-3" : "mb-8"}`}>
            <div>
              <SectionLabel>Avaliações de alunos</SectionLabel>
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2">O que dizem quem já comprou</h2>
            </div>
            <StarRating value={apostila.rating_avg} count={apostila.rating_count} size="lg" />
          </div>

          {canReview && (
            <form onSubmit={submitReview} className="bg-blue-50 border border-blue-200 p-6 mb-8" data-testid="review-form">
              <div className="font-display font-bold text-slate-900 mb-3 flex items-center gap-2"><MessageSquare className="h-4 w-4" aria-hidden="true" /> Deixe sua avaliação</div>
              <div className="mb-3"><StarRating value={myReviewRating} size="md" showCount={false} onChange={setMyReviewRating} /></div>
              <textarea rows={3} value={myReviewComment} onChange={(e) => setMyReviewComment(e.target.value)} placeholder="Conte sua experiência com a apostila..." required minLength={3} maxLength={500} className="w-full px-3 py-2 border border-slate-300 focus:border-blue-600 focus:outline-none text-sm bg-white rounded-md" data-testid="review-comment" />
              {reviewMsg && <div className="text-sm mt-2" data-testid="review-msg">{reviewMsg}</div>}
              <button type="submit" className="mt-3 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-2 text-sm transition-colors rounded-md" data-testid="review-submit">Enviar avaliação</button>
            </form>
          )}

          {reviews.length === 0 ? (
            <p className="text-slate-500 text-sm" data-testid="reviews-empty">Ainda não há avaliações para esta apostila. Seja o primeiro a avaliar após a compra!</p>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.map((r) => (
                <li key={r.id} className="bg-white border border-slate-200 p-5 rounded-md" data-testid={`review-${r.id}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-display font-bold text-slate-900">{r.user_name}</div>
                    <StarRating value={r.rating} size="sm" showCount={false} />
                  </div>
                  <p className="text-slate-700 text-sm leading-relaxed">"{r.comment}"</p>
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mt-3">{new Date(r.created_at).toLocaleDateString("pt-BR")}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.3)]" data-testid="mobile-buy-bar">
        <div>
          {apostila.original_price > apostila.price && <div className="text-xs text-slate-400 line-through leading-none">{brl(apostila.original_price)}</div>}
          <div className="font-display font-black text-xl text-slate-900 leading-tight">{brl(finalPrice)}</div>
        </div>
        <button onClick={buy} disabled={creating} className="bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold px-6 py-3 text-sm rounded-md" data-testid="mobile-buy-button">
          {creating ? "Processando..." : "Comprar agora"}
        </button>
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────
function SectionLabel({ children }) {
  return <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-700">{children}</div>;
}

function StatItem({ icon: Icon, label, value, highlight }) {
  return (
    <div className="flex items-start gap-3" data-testid={`stat-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <div className={`h-10 w-10 grid place-items-center shrink-0 ${highlight ? "bg-blue-700 text-white" : "bg-white/10 text-blue-400"}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.15em] text-slate-400">{label}</div>
        <div className={`font-display font-black text-base sm:text-lg leading-tight mt-0.5 ${highlight ? "text-blue-400" : "text-white"}`}>{value}</div>
      </div>
    </div>
  );
}

function SmallStat({ icon: Icon, label, value }) {
  return (
    <div className="bg-slate-50 border border-slate-200 p-3 text-center">
      <Icon className="h-4 w-4 mx-auto text-slate-700 mb-1" aria-hidden="true" />
      <div className="text-xs font-mono uppercase tracking-wider text-slate-500">{label}</div>
      <div className="font-display font-bold text-slate-900 text-sm">{value}</div>
    </div>
  );
}

function ConcursoFact({ label, value }) {
  return (
    <div className="bg-slate-50 border border-slate-200 p-4">
      <div className="text-xs font-mono uppercase tracking-[0.15em] text-slate-500">{label}</div>
      <div className="font-display font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}

function Step({ n, icon: Icon, title, desc }) {
  return (
    <div className="bg-white border border-slate-200 p-5 rounded-md" data-testid={`step-${n}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-blue-700">{n}</span>
        <Icon className="h-5 w-5 text-slate-700" aria-hidden="true" />
      </div>
      <div className="font-display font-bold text-slate-900">{title}</div>
      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{desc}</p>
    </div>
  );
}

function FAQItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="group bg-white border border-slate-200 px-5 py-3 rounded-md" open={open} onToggle={(e) => setOpen(e.target.open)} data-testid="faq-item">
      <summary className="cursor-pointer list-none flex items-center justify-between font-display font-bold text-slate-900">
        <span className="flex items-center gap-2"><ScrollText className="h-4 w-4 text-blue-700" aria-hidden="true" />{q}</span>
        <span className={`transition-transform ${open ? "rotate-45" : ""}`}>+</span>
      </summary>
      <p className="text-sm text-slate-700 leading-relaxed mt-3 pl-6">{a}</p>
    </details>
  );
}
