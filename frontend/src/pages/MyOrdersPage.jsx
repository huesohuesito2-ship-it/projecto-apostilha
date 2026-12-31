import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { useSiteContact } from "@/lib/siteContact";
import { Download, Loader2, Clock, CheckCircle2, XCircle, ShoppingBag, Eye, LifeBuoy, Library, ListChecks } from "lucide-react";

const STATUS_MAP = {
  pending: { label: "Aguardando pagamento", color: "bg-blue-50 text-blue-900 border-blue-200", bar: "bg-blue-700", icon: Clock },
  approved: { label: "Liberado", color: "bg-emerald-50 text-emerald-800 border-emerald-200", bar: "bg-emerald-500", icon: CheckCircle2 },
  rejected: { label: "Recusado", color: "bg-red-50 text-red-700 border-red-200", bar: "bg-red-500", icon: XCircle },
  cancelled: { label: "Cancelado", color: "bg-slate-50 text-slate-700 border-slate-200", bar: "bg-slate-400", icon: XCircle },
};

const FILTERS = [
  { id: "all", label: "Todos" },
  { id: "approved", label: "Liberados" },
  { id: "pending", label: "Pendentes" },
  { id: "closed", label: "Recusados / cancelados" },
];

export default function MyOrdersPage() {
  const { support_email: supportEmail } = useSiteContact();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [refunds, setRefunds] = useState({});

  useEffect(() => {
    api.get("/orders").then((r) => setOrders(r.data)).catch(() => {}).finally(() => setLoading(false));
    api.get("/refund-requests/mine").then((r) => setRefunds(Object.fromEntries(r.data.map((x) => [x.order_id, x.status])))).catch(() => {});
  }, []);

  const downloadPdf = async (apostilaId, title) => {
    try {
      const res = await api.get(`/files/pdf/${apostilaId}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert("Erro ao baixar PDF: " + (e.response?.data?.detail || e.message));
    }
  };

  const counts = useMemo(() => ({
    approved: orders.filter((o) => o.status === "approved").length,
    pending: orders.filter((o) => o.status === "pending").length,
    closed: orders.filter((o) => o.status === "rejected" || o.status === "cancelled").length,
  }), [orders]);

  const visible = orders.filter((o) =>
    filter === "all" ? true : filter === "closed" ? (o.status === "rejected" || o.status === "cancelled") : o.status === filter
  );

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="my-orders-page">
      <section className="bg-slate-900 text-white pt-12 pb-20 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Minha conta</div>
          <h1 className="font-display text-3xl lg:text-5xl font-black tracking-tighter">Meus Pedidos</h1>
          <p className="text-slate-300 mt-3 max-w-xl">Acompanhe seus pagamentos e acesse suas apostilas liberadas, online ou em PDF.</p>
        </div>
      </section>

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 -mt-10 pb-16">
        <div className="grid grid-cols-3 gap-3 mb-8" data-testid="orders-summary">
          <SummaryCard icon={Library} label="Liberadas" value={counts.approved} tone="text-emerald-600" testid="summary-approved" />
          <SummaryCard icon={Clock} label="Pendentes" value={counts.pending} tone="text-blue-700" testid="summary-pending" />
          <SummaryCard icon={ShoppingBag} label="Total de pedidos" value={orders.length} tone="text-slate-900" testid="summary-total" />
        </div>

        <Link to="/saldo" className="flex items-center justify-between gap-4 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-5 py-4 mb-8 transition-colors" data-testid="orders-referral-banner">
          <span className="text-sm text-slate-900"><strong>Indique e ganhe 20%</strong> de cada compra dos seus indicados em saldo. Pegue seu link de indicação.</span>
          <span className="text-sm font-bold text-slate-900 whitespace-nowrap">Ver meu link →</span>
        </Link>

        {orders.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Filtrar pedidos">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${filter === f.id ? "bg-blue-700 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-blue-700"} rounded-md`}
                data-testid={`orders-filter-${f.id}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 bg-white border border-slate-200 rounded-md" data-testid="empty-orders">
            <ShoppingBag className="h-12 w-12 text-slate-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="font-display font-bold text-xl text-slate-900">Você ainda não tem pedidos</h3>
            <p className="text-slate-500 mt-2">Comece escolhendo sua primeira apostila.</p>
            <Link to="/apostilas" className="inline-block mt-6 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 transition-colors rounded-md" data-testid="empty-orders-cta">
              Ver apostilas
            </Link>
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-14 bg-white border border-slate-200 text-slate-500 rounded-md" data-testid="orders-filter-empty">Nenhum pedido nesta categoria.</div>
        ) : (
          <div className="space-y-4">
            {visible.map((o) => {
              const s = STATUS_MAP[o.status] || STATUS_MAP.pending;
              const isSim = o.item_type === "simulado";
              return (
                <article key={o.id} className="bg-white border border-slate-200 flex overflow-hidden rounded-md" data-testid={`order-${o.id}`}>
                  <div className={`w-1.5 shrink-0 ${s.bar}`} aria-hidden="true" />
                  <div className="flex-1 p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-slate-500">
                        {isSim ? <ListChecks className="h-3.5 w-3.5" aria-hidden="true" /> : <Library className="h-3.5 w-3.5" aria-hidden="true" />}
                        {isSim ? "Simulado" : "Apostila"} · Pedido #{o.id.slice(0, 8)}
                      </div>
                      <h3 className="font-display font-bold text-lg text-slate-900 mt-1">{o.apostila_title}</h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-500 font-mono uppercase tracking-wider">
                        <span>{new Date(o.created_at).toLocaleDateString("pt-BR")}</span>
                        <span aria-hidden="true">·</span>
                        <span>{o.payment_method === "pix" ? "PIX" : "Cartão"}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-slate-900">{brl(o.amount)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-mono uppercase tracking-wider font-bold ${s.color}`} data-testid={`order-status-${o.id}`}>
                        <s.icon className="h-3.5 w-3.5" aria-hidden="true" /> {s.label}
                      </div>
                      {o.status === "pending" && o.payment_method === "pix" && (
                        <Link to={`/pagamento/${o.id}`} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 py-2 text-sm transition-colors rounded-md" data-testid={`pay-pix-${o.id}`}>
                          Pagar PIX
                        </Link>
                      )}
                      {o.status === "pending" && o.payment_method === "card" && o.checkout_url && (
                        <a href={o.checkout_url} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 py-2 text-sm transition-colors rounded-md" data-testid={`pay-card-${o.id}`}>
                          Pagar Cartão
                        </a>
                      )}
                      {o.status === "approved" && isSim && (
                        <Link to={`/simulados/${o.simulado_id}`} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2 rounded-md" data-testid={`open-simulado-${o.id}`}>
                          Fazer simulado
                        </Link>
                      )}
                      {o.status === "approved" && !isSim && (
                        <>
                          <Link to={`/ler/${o.apostila_id}`} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2 rounded-md" data-testid={`read-pdf-${o.id}`}>
                            <Eye className="h-4 w-4" aria-hidden="true" /> Ler online
                          </Link>
                          <button onClick={() => downloadPdf(o.apostila_id, o.apostila_title)} className="bg-slate-900 hover:bg-black text-white font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2 rounded-md" data-testid={`download-pdf-${o.id}`}>
                            <Download className="h-4 w-4" aria-hidden="true" /> Baixar
                          </button>
                        </>
                      )}
                      {o.status === "approved" && (refunds[o.id] ? (
                        <span className="px-3 py-2 border border-slate-200 bg-slate-50 text-xs font-mono uppercase tracking-wider font-bold text-slate-600" data-testid={`refund-status-${o.id}`}>
                          Reembolso solicitado
                        </span>
                      ) : (
                        <Link to={`/reembolso/${o.id}`} className="border border-slate-300 hover:border-blue-700 text-slate-800 font-bold px-4 py-2 text-sm transition-colors rounded-md" data-testid={`refund-btn-${o.id}`}>
                          Reembolso
                        </Link>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="mt-10 bg-white border border-slate-200 p-6 flex items-start gap-4 rounded-md" data-testid="orders-help">
          <LifeBuoy className="h-6 w-6 text-blue-700 shrink-0" aria-hidden="true" />
          <div className="text-sm text-slate-700">
            <div className="font-display font-bold text-slate-900">Precisa de ajuda com um pedido?</div>
            <p className="mt-1">PIX confirma em segundos; cartão pode levar até 24h. Se algo não foi liberado, veja a <Link to="/faq" className="font-bold underline">central de ajuda</Link>{supportEmail ? <> ou escreva para <a href={`mailto:${supportEmail}`} className="font-bold underline" data-testid="orders-support-email">{supportEmail}</a>.</> : "."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone, testid }) {
  return (
    <div className="bg-white border border-slate-200 p-4 sm:p-5 shadow-[0_12px_24px_-16px_rgba(15,23,42,0.35)] rounded-md" data-testid={testid}>
      <Icon className={`h-5 w-5 ${tone}`} aria-hidden="true" />
      <div className="font-display font-black text-3xl text-slate-900 mt-2 leading-none">{value}</div>
      <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-1.5">{label}</div>
    </div>
  );
}
