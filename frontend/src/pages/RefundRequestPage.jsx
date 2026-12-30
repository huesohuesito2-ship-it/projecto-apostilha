import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { api, formatApiError } from "@/lib/api";

const inputCls = "w-full px-4 py-3 border border-slate-300 focus:border-blue-600 focus:outline-none text-sm bg-white rounded-md";
const labelCls = "block text-sm font-bold text-slate-900 mb-2";

function YesNo({ value, onChange, name }) {
  return (
    <div className="flex gap-3" role="radiogroup">
      {[[true, "Sim"], [false, "Não"]].map(([v, l]) => (
        <button key={l} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          data-testid={`${name}-${v ? "yes" : "no"}`}
          className={`px-6 py-3 text-sm font-bold border transition-colors ${value === v ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300 hover:border-blue-700"} rounded-md`}>
          {l}
        </button>
      ))}
    </div>
  );
}

export default function RefundRequestPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [f, setF] = useState({ product: "", model: "", purchase_date: "", payment_method: "", downloaded: null, shared: null, reason: "" });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    api.get("/refund-requests/mine").then((r) => { if (r.data.some((x) => x.order_id === orderId)) navigate("/pedidos", { replace: true }); }).catch(() => {});
    api.get(`/orders/${orderId}`).then((r) => {
      const o = r.data;
      if (o.status !== "approved") { navigate("/pedidos", { replace: true }); return; }
      setF((p) => ({
        ...p, product: o.apostila_title || "", purchase_date: (o.created_at || "").slice(0, 10),
        payment_method: o.payment_method === "card" ? "card" : o.payment_method === "pix" ? "pix" : "",
      }));
    }).catch(() => navigate("/pedidos", { replace: true })).finally(() => setLoading(false));
  }, [orderId, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!f.payment_method) return setError("Escolha a forma de pagamento.");
    if (f.downloaded === null || f.shared === null) return setError("Responda as perguntas de Sim ou Não.");
    setBusy(true);
    try {
      await api.post(`/orders/${orderId}/refund-request`, {
        product: f.product, model: f.model, purchase_date: f.purchase_date, payment_method: f.payment_method,
        downloaded: f.downloaded, shared_with_third_parties: f.shared, reason: f.reason,
      });
      setSent(true);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="grid place-items-center py-32"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  if (sent) {
    return (
      <div className="bg-slate-50 min-h-[70vh] grid place-items-center px-4 py-16" data-testid="refund-success">
        <div className="bg-white border border-slate-200 max-w-lg w-full p-8 text-center rounded-md">
          <CheckCircle2 className="h-14 w-14 text-emerald-500 mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-black tracking-tighter text-slate-900 mt-4">Solicitação enviada</h1>
          <p className="text-slate-600 mt-3" data-testid="refund-success-message">Recebemos sua solicitação de reembolso e o prazo para análise é de cinco dias úteis.</p>
          <Link to="/pedidos" className="inline-block mt-6 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 transition-colors rounded-md" data-testid="refund-back-orders">Voltar para Meus Pedidos</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="refund-page">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12">
        <Link to="/pedidos" className="text-sm text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-6" data-testid="refund-back"><ArrowLeft className="h-4 w-4" /> Voltar aos pedidos</Link>
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-700 mb-2">Garantia de 7 dias</div>
        <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Solicitar reembolso</h1>
        <p className="text-slate-600 mt-2 text-sm">Preencha o formulário abaixo. Nossa equipe analisa em até cinco dias úteis.</p>

        <form onSubmit={submit} className="bg-white border border-slate-200 p-6 sm:p-8 mt-8 space-y-6 rounded-md" data-testid="refund-form">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3" role="alert" data-testid="refund-error">{error}</div>}

          <div>
            <label className={labelCls} htmlFor="rf-product">Qual produto foi adquirido?</label>
            <input id="rf-product" required minLength={2} maxLength={200} className={inputCls} value={f.product} onChange={(e) => set("product", e.target.value)} data-testid="refund-product" />
          </div>
          <div>
            <label className={labelCls} htmlFor="rf-model">Qual o modelo do produto adquirido?</label>
            <input id="rf-model" required maxLength={200} className={inputCls} placeholder="Ex.: Apostila PDF, Simulado online" value={f.model} onChange={(e) => set("model", e.target.value)} data-testid="refund-model" />
          </div>
          <div>
            <label className={labelCls} htmlFor="rf-date">Qual a data da compra?</label>
            <input id="rf-date" type="date" required className={inputCls} value={f.purchase_date} onChange={(e) => set("purchase_date", e.target.value)} data-testid="refund-date" />
          </div>
          <div>
            <div className={labelCls}>Qual foi a forma de pagamento?</div>
            <div className="flex gap-3" role="radiogroup">
              {[["pix", "PIX"], ["card", "Cartão"]].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={f.payment_method === v} onClick={() => set("payment_method", v)} data-testid={`refund-payment-${v}`}
                  className={`px-6 py-3 text-sm font-bold border transition-colors ${f.payment_method === v ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300 hover:border-blue-700"} rounded-md`}>{l}</button>
              ))}
            </div>
          </div>
          <div>
            <div className={labelCls}>Você realizou o download do produto?</div>
            <YesNo name="refund-downloaded" value={f.downloaded} onChange={(v) => set("downloaded", v)} />
          </div>
          <div>
            <div className={labelCls}>Você compartilhou o material baixado com terceiros?</div>
            <YesNo name="refund-shared" value={f.shared} onChange={(v) => set("shared", v)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="rf-reason">Justificativa da solicitação de reembolso. Qual o motivo do reembolso?</label>
            <textarea id="rf-reason" required minLength={10} maxLength={3000} rows={5} className={inputCls} placeholder="Explique com suas palavras (mínimo 10 caracteres)" value={f.reason} onChange={(e) => set("reason", e.target.value)} data-testid="refund-reason" />
          </div>

          <button type="submit" disabled={busy} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 transition-colors inline-flex items-center justify-center gap-2 rounded-md" data-testid="refund-submit">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Enviar solicitação
          </button>
        </form>
      </div>
    </div>
  );
}
