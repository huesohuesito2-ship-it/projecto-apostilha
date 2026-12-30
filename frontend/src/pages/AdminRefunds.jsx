import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, XCircle, Clock } from "lucide-react";
import { api, brl, formatApiError } from "@/lib/api";

const STATUS = {
  pending: { label: "Pendente", cls: "bg-blue-50 text-blue-900 border-blue-200", icon: Clock },
  approved: { label: "Aprovado", cls: "bg-emerald-50 text-emerald-800 border-emerald-200", icon: CheckCircle2 },
  denied: { label: "Recusado", cls: "bg-red-50 text-red-700 border-red-200", icon: XCircle },
};
const FILTERS = [["pending", "Pendentes"], ["approved", "Aprovados"], ["denied", "Recusados"], ["all", "Todos"]];

const fmtDate = (d) => (d ? d.split("-").reverse().join("/") : "—");

function Row({ label, children }) {
  return (
    <div>
      <dt className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900 mt-0.5">{children}</dd>
    </div>
  );
}

export function RefundsTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    const { data } = await api.get("/admin/refund-requests");
    setItems(data);
    setLoading(false);
  };
  useEffect(() => { load().catch(() => setLoading(false)); }, []);

  const decide = async (r, action) => {
    const verb = action === "approve" ? "APROVAR" : "RECUSAR";
    if (!window.confirm(`${verb} o reembolso de ${r.user_name}? Um e-mail será enviado ao aluno.`)) return;
    setBusy(r.id);
    setError("");
    try {
      await api.post(`/admin/refund-requests/${r.id}/${action}`);
      await load();
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const visible = filter === "all" ? items : items.filter((i) => i.status === filter);
  const pendingCount = items.filter((i) => i.status === "pending").length;

  return (
    <div data-testid="refunds-tab">
      <div className="flex flex-wrap gap-2 mb-4">
        {FILTERS.map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} data-testid={`refund-filter-${id}`}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider ${filter === id ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-slate-900"} rounded-md`}>
            {label}{id === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500 mb-4">Ao aprovar, o aluno recebe um e-mail. O estorno do dinheiro é feito manualmente por você na sua conta de pagamento.</p>
      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mb-4" role="alert" data-testid="refunds-error">{error}</div>}

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : visible.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center text-slate-500 rounded-md" data-testid="refunds-empty">Nenhuma solicitação de reembolso nesta categoria.</div>
      ) : (
        <div className="space-y-4">
          {visible.map((r) => {
            const st = STATUS[r.status] || STATUS.pending;
            return (
              <article key={r.id} className="bg-white border border-slate-200 p-5 sm:p-6 rounded-md" data-testid={`refund-card-${r.id}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-display font-bold text-lg text-slate-900">{r.user_name}</div>
                    <div className="text-xs font-mono text-slate-500">{r.user_email} · Pedido #{r.order_id.slice(0, 8)} · Solicitado em {new Date(r.created_at).toLocaleString("pt-BR")}</div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] font-mono uppercase tracking-wider font-bold ${st.cls}`} data-testid={`refund-status-${r.id}`}>
                    <st.icon className="h-3.5 w-3.5" aria-hidden="true" /> {st.label}
                  </span>
                </div>
                <dl className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-5">
                  <Row label="Produto">{r.product}</Row>
                  <Row label="Modelo">{r.model}</Row>
                  <Row label="Data da compra">{fmtDate(r.purchase_date)}</Row>
                  <Row label="Forma de pagamento">{r.payment_method === "pix" ? "PIX" : "Cartão"}</Row>
                  <Row label="Valor pago">{r.amount != null ? brl(r.amount) : "—"}</Row>
                  <Row label="Fez o download?">{r.downloaded ? "Sim" : "Não"}</Row>
                  <Row label="Compartilhou com terceiros?">
                    <span className={r.shared_with_third_parties ? "font-bold text-red-600" : ""}>{r.shared_with_third_parties ? "Sim" : "Não"}</span>
                  </Row>
                </dl>
                <div className="mt-5">
                  <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-1">Justificativa</div>
                  <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 p-4 whitespace-pre-wrap break-words" data-testid={`refund-reason-${r.id}`}>{r.reason}</p>
                </div>
                {r.status === "pending" && (
                  <div className="flex gap-3 mt-5">
                    <button disabled={busy === r.id} onClick={() => decide(r, "approve")} data-testid={`refund-approve-${r.id}`}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold px-6 py-2.5 text-sm transition-colors inline-flex items-center gap-2 rounded-md">
                      {busy === r.id && <Loader2 className="h-4 w-4 animate-spin" />} Aprovar
                    </button>
                    <button disabled={busy === r.id} onClick={() => decide(r, "deny")} data-testid={`refund-deny-${r.id}`}
                      className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold px-6 py-2.5 text-sm transition-colors rounded-md">
                      Negar
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
