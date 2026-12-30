import { useEffect, useState, useCallback } from "react";
import { BalanceToggle } from "@/components/wallet/BalanceToggle";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api, brl, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Loader2, ListChecks, Clock, Layers, Lock, Play, Trophy, ShieldCheck, History } from "lucide-react";
import { fmtDuration } from "@/lib/simulados";

export default function SimuladoDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sim, setSim] = useState(null);
  const [rank, setRank] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("pix");
  const [useBalance, setUseBalance] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([api.get(`/simulados/${id}`), api.get(`/simulados/${id}/ranking`)]);
      setSim(s.data);
      setRank(r.data);
    } catch {
      setSim(null);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load, user]);

  const start = async () => {
    if (!user) { navigate(`/login?redirect=/simulados/${id}`); return; }
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/simulados/${id}/start`);
      navigate(`/prova/${data.attempt_id}`);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      setBusy(false);
    }
  };

  const buy = async () => {
    if (!user) { navigate(`/login?redirect=/simulados/${id}`); return; }
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/orders", { simulado_id: id, payment_method: method, use_balance: useBalance });
      if (data.mp_error) { setError(`Não foi possível processar agora: ${data.mp_error}`); setBusy(false); return; }
      if (method === "card" && data.checkout_url && data.status === "pending") { window.location.href = data.checkout_url; return; }
      navigate(`/pagamento/${data.id}`);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      setBusy(false);
    }
  };

  if (loading) return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (!sim) return <div className="min-h-[60vh] grid place-items-center text-slate-500" data-testid="simulado-not-found">Simulado não encontrado.</div>;

  const inProgress = sim.my_attempts.find((a) => a.status === "in_progress");
  const finished = sim.my_attempts.filter((a) => a.status === "finished");
  const free = sim.price === 0;

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="simulado-detail">
      <section className="bg-slate-950 text-white py-12 border-b-4 border-blue-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link to="/simulados" className="text-sm text-slate-400 hover:text-white inline-flex items-center gap-1 mb-6" data-testid="simulado-back"><ArrowLeft className="h-4 w-4" /> Todos os simulados</Link>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">{[sim.organization, sim.role_target].filter(Boolean).join(" · ") || "Simulado"}</div>
          <h1 className="font-display text-3xl lg:text-5xl font-black tracking-tight leading-[1.05] max-w-4xl" data-testid="simulado-title">{sim.title}</h1>
          <div className="flex flex-wrap gap-x-8 gap-y-2 mt-6 text-sm text-slate-300 font-mono uppercase tracking-wider">
            <span className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-blue-400" /> {sim.question_count} {sim.question_count === 1 ? "questão" : "questões"}</span>
            <span className="flex items-center gap-2"><Layers className="h-4 w-4 text-blue-400" /> {sim.disciplines.length} disciplinas</span>
            <span className="flex items-center gap-2"><Clock className="h-4 w-4 text-blue-400" /> {sim.duration_minutes ? `${sim.duration_minutes} minutos` : "Sem limite de tempo"}</span>
            {sim.banca && <span>Banca: {sim.banca}</span>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-white border border-slate-200 p-6 rounded-md">
            <h2 className="font-display font-bold text-xl text-slate-900">Sobre este simulado</h2>
            <p className="text-slate-600 mt-3 leading-relaxed">{sim.description || "Simulado com questões objetivas, gabarito comentado e correção automática."}</p>
          </div>

          <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="simulado-disciplines">
            <h2 className="font-display font-bold text-xl text-slate-900">Disciplinas e distribuição</h2>
            <div className="mt-5 space-y-4">
              {sim.disciplines.map((d) => (
                <div key={d.name}>
                  <div className="flex justify-between text-sm"><span className="font-semibold text-slate-800">{d.name}</span><span className="font-mono text-slate-500">{d.count} {d.count === 1 ? "questão" : "questões"}</span></div>
                  <div className="h-2 bg-slate-100 mt-1.5"><div className="h-2 bg-slate-900" style={{ width: `${(100 * d.count) / Math.max(sim.question_count, 1)}%` }} /></div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="simulado-ranking">
            <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2"><Trophy className="h-5 w-5 text-blue-600" /> Ranking</h2>
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-1">{rank?.total_participants || 0} {(rank?.total_participants || 0) === 1 ? "participante" : "participantes"}{rank?.my_position ? ` · sua posição: ${rank.my_position}º` : ""}</p>
            {rank?.top?.length ? (
              <table className="w-full text-sm mt-4">
                <thead><tr className="text-left text-xs font-mono uppercase tracking-wider text-slate-500 border-b border-slate-200"><th className="py-2">#</th><th>Aluno</th><th>Nota</th><th className="text-right">Tempo</th></tr></thead>
                <tbody>
                  {rank.top.map((r) => (
                    <tr key={r.position} className={`border-b border-slate-100 ${r.is_me ? "bg-blue-50 font-bold" : ""}`}>
                      <td className="py-2.5">{r.position}º</td><td>{r.name}{r.is_me && " (você)"}</td><td>{r.score}%</td><td className="text-right font-mono">{fmtDuration(r.duration_seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-slate-500 text-sm mt-4">Seja o primeiro a aparecer no ranking.</p>}
          </div>
        </div>

        <aside className="lg:col-span-5 order-first lg:order-none">
          <div className="lg:sticky lg:top-24 space-y-4">
            <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="simulado-buy-box">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-500">{free ? "Acesso" : "Valor único · acesso vitalício"}</div>
              <div className="font-display font-black text-4xl text-slate-900 mt-1" data-testid="simulado-price">{free ? "Grátis" : brl(sim.price)}</div>
              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 mt-4" data-testid="simulado-error">{error}</div>}

              {(sim.has_access || free) ? (
                <>
                  <button onClick={start} disabled={busy} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-5 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="simulado-start">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {inProgress ? "Continuar prova" : finished.length ? "Refazer simulado" : "Iniciar simulado"}
                  </button>
                  {!user && null}
                </>
              ) : (
                <>
                  <div className="mt-5"><BalanceToggle price={sim.price} useBalance={useBalance} setUseBalance={setUseBalance} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    {[["pix", "PIX", "Liberação imediata"], ["card", "Cartão", "Parcele no cartão (condições do Mercado Pago)"]].map(([v, t, d]) => (
                      <button key={v} onClick={() => setMethod(v)} className={`text-left p-3 border ${method === v ? "border-blue-700 bg-blue-50" : "border-slate-200"}`} data-testid={`simulado-method-${v}`}>
                        <div className="font-bold text-sm text-slate-900">{t}</div><div className="text-xs text-slate-500">{d}</div>
                      </button>
                    ))}
                  </div>
                  <button onClick={buy} disabled={busy} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-4 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="simulado-buy">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Comprar · {brl(sim.price)}
                  </button>
                </>
              )}
              {!user && free && <p className="text-xs text-slate-500 mt-3">É preciso estar logado. O cadastro é gratuito.</p>}
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-4"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Pagamento seguro · Garantia de 7 dias</div>
            </div>

            {finished.length > 0 && (
              <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="simulado-my-attempts">
                <h3 className="font-display font-bold text-slate-900 flex items-center gap-2"><History className="h-4 w-4" /> Suas tentativas</h3>
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {finished.slice(0, 5).map((a) => (
                    <li key={a.id} className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">{new Date(a.finished_at).toLocaleDateString("pt-BR")} · <strong className="text-slate-900">{a.score}%</strong></span>
                      <Link to={`/resultado/${a.id}`} className="font-bold text-slate-900 border-b-2 border-blue-600" data-testid={`attempt-link-${a.id}`}>Ver correção</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
