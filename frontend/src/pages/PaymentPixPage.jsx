import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { Copy, CheckCircle2, Loader2, Clock, ArrowRight } from "lucide-react";

export default function PaymentPixPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const fetch = useCallback(async () => {
    try {
      const { data } = await api.get(`/orders/${orderId}`);
      setOrder(data);
    } catch {}
    setLoading(false);
  }, [orderId]);

  useEffect(() => {
    fetch();
    const interval = setInterval(fetch, 5000); // poll every 5s
    return () => clearInterval(interval);
  }, [fetch]);

  const copy = () => {
    if (!order?.pix_copy_paste) return;
    navigator.clipboard.writeText(order.pix_copy_paste);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return <div className="min-h-screen grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  }

  if (!order) {
    return <div className="min-h-screen grid place-items-center text-slate-500">Pedido não encontrado.</div>;
  }

  if (order.status === "approved") {
    return (
      <div className="min-h-screen grid place-items-center bg-emerald-50 px-4" data-testid="payment-approved">
        <div className="max-w-md text-center">
          <div className="h-20 w-20 bg-emerald-500 rounded-full mx-auto grid place-items-center mb-6">
            <CheckCircle2 className="h-12 w-12 text-white" />
          </div>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-emerald-700 mb-2">Pagamento confirmado</div>
          <h1 className="font-display text-4xl font-black tracking-tighter text-slate-900">Tudo certo!</h1>
          <p className="text-slate-600 mt-3">{order.item_type === "simulado" ? "Seu simulado" : "Sua apostila"} <strong>{order.apostila_title}</strong> foi liberado e já está disponível na sua conta.</p>
          <Link to={order.item_type === "simulado" ? `/simulados/${order.simulado_id}` : "/pedidos"} className="inline-flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-bold px-8 py-4 mt-8 transition-colors" data-testid="go-to-orders">
            {order.item_type === "simulado" ? "Fazer o simulado" : "Acessar minha apostila"} <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen py-12" data-testid="pix-payment-page">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-slate-200 p-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Pagamento via PIX</div>
          <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Pague para liberar sua apostila</h1>
          <p className="text-slate-600 mt-2">Escaneie o QR code com o app do seu banco ou copie o código PIX abaixo.</p>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="bg-white border border-slate-200 p-6 text-center">
              {order.pix_qr_code_base64 ? (
                <img src={`data:image/png;base64,${order.pix_qr_code_base64}`} alt="QR Code PIX" className="w-full max-w-xs mx-auto" data-testid="pix-qr-image" />
              ) : (
                <div className="aspect-square bg-slate-100 grid place-items-center text-slate-400 text-sm">QR code indisponível</div>
              )}
              <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-3">QR Code · Pague em segundos</div>
            </div>

            <div>
              <div className="bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 mb-4">
                <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <strong>Aguardando pagamento.</strong> Após o pagamento, sua apostila será liberada automaticamente em até 1 minuto.
                </div>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex justify-between text-sm"><span className="text-slate-500">Apostila</span><span className="font-bold text-slate-900 text-right">{order.apostila_title}</span></div>
                <div className="flex justify-between text-sm"><span className="text-slate-500">Valor</span><span className="font-bold text-slate-900">{brl(order.amount)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-slate-500">Status</span><span className="font-bold text-amber-600 uppercase text-xs font-mono tracking-wider">Pendente</span></div>
              </div>

              {order.pix_copy_paste && (
                <>
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">Código PIX (copia e cola)</div>
                  <div className="bg-slate-50 border border-slate-200 p-3 font-mono text-xs break-all max-h-32 overflow-auto" data-testid="pix-copy-paste">{order.pix_copy_paste}</div>
                  <button onClick={copy} className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 mt-3 transition-colors flex items-center justify-center gap-2" data-testid="copy-pix-button">
                    {copied ? <><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Código copiado!</> : <><Copy className="h-4 w-4" /> Copiar código</>}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between text-xs font-mono uppercase tracking-wider text-slate-500">
            <span>Pedido #{order.id.slice(0, 8)}</span>
            <button onClick={fetch} className="hover:text-slate-900 inline-flex items-center gap-1" data-testid="refresh-status">
              <Loader2 className="h-3 w-3" /> Atualizar status
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
