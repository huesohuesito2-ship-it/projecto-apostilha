import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { Download, Loader2, Clock, CheckCircle2, XCircle, ShoppingBag, Eye } from "lucide-react";

const STATUS_MAP = {
  pending: { label: "Pendente", color: "bg-amber-50 text-amber-700 border-amber-200", icon: Clock },
  approved: { label: "Aprovado", color: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: CheckCircle2 },
  rejected: { label: "Rejeitado", color: "bg-red-50 text-red-700 border-red-200", icon: XCircle },
  cancelled: { label: "Cancelado", color: "bg-slate-50 text-slate-700 border-slate-200", icon: XCircle },
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/orders").then((r) => setOrders(r.data)).catch(() => {}).finally(() => setLoading(false));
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

  return (
    <div className="bg-white min-h-screen" data-testid="my-orders-page">
      <section className="bg-slate-900 text-white py-12 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 mb-3">Minha conta</div>
          <h1 className="font-display text-3xl lg:text-5xl font-black tracking-tighter">Meus Pedidos</h1>
          <p className="text-slate-300 mt-3">Acompanhe o status dos seus pedidos e baixe suas apostilas liberadas.</p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>
        ) : orders.length === 0 ? (
          <div className="text-center py-24" data-testid="empty-orders">
            <ShoppingBag className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <h3 className="font-display font-bold text-xl text-slate-900">Você ainda não tem pedidos</h3>
            <p className="text-slate-500 mt-2">Comece escolhendo sua primeira apostila.</p>
            <Link to="/apostilas" className="inline-block mt-6 bg-slate-900 hover:bg-black text-white font-bold px-6 py-3 transition-colors">
              Ver apostilas
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((o) => {
              const s = STATUS_MAP[o.status] || STATUS_MAP.pending;
              return (
                <div key={o.id} className="bg-white border border-slate-200 p-6" data-testid={`order-${o.id}`}>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">Pedido · #{o.id.slice(0, 8)}</div>
                      <h3 className="font-display font-bold text-lg text-slate-900 mt-1">{o.apostila_title}</h3>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500 font-mono uppercase tracking-wider">
                        <span>{new Date(o.created_at).toLocaleDateString("pt-BR")}</span>
                        <span>·</span>
                        <span>{o.payment_method === "pix" ? "PIX" : "Cartão"}</span>
                        <span>·</span>
                        <span className="font-bold text-slate-900">{brl(o.amount)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-mono uppercase tracking-wider font-bold ${s.color}`} data-testid={`order-status-${o.id}`}>
                        <s.icon className="h-3.5 w-3.5" /> {s.label}
                      </div>
                      {o.status === "pending" && o.payment_method === "pix" && (
                        <Link to={`/pagamento/${o.id}`} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 py-2 text-sm transition-colors" data-testid={`pay-pix-${o.id}`}>
                          Pagar PIX
                        </Link>
                      )}
                      {o.status === "pending" && o.payment_method === "card" && o.checkout_url && (
                        <a href={o.checkout_url} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 py-2 text-sm transition-colors" data-testid={`pay-card-${o.id}`}>
                          Pagar Cartão
                        </a>
                      )}
                      {o.status === "approved" && o.item_type === "simulado" && (
                        <Link to={`/simulados/${o.simulado_id}`} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2" data-testid={`open-simulado-${o.id}`}>
                          Fazer simulado
                        </Link>
                      )}
                      {o.status === "approved" && o.item_type !== "simulado" && (
                        <>
                          <Link to={`/ler/${o.apostila_id}`} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2" data-testid={`read-pdf-${o.id}`}>
                            <Eye className="h-4 w-4" /> Ler online
                          </Link>
                          <button onClick={() => downloadPdf(o.apostila_id, o.apostila_title)} className="bg-slate-900 hover:bg-black text-white font-bold px-4 py-2 text-sm transition-colors inline-flex items-center gap-2" data-testid={`download-pdf-${o.id}`}>
                            <Download className="h-4 w-4" /> Baixar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
