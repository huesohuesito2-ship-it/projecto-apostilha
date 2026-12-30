import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { Copy, CheckCircle2, Loader2, Clock, ArrowRight, ShieldCheck, Smartphone, QrCode, Lock } from "lucide-react";

const STEPS = [
  { icon: QrCode, title: "Abra o app do seu banco", desc: "Escolha pagar com PIX e leia o QR code ou use o copia e cola." },
  { icon: Smartphone, title: "Confirme o pagamento", desc: "Confira o valor e finalize. Leva poucos segundos." },
  { icon: CheckCircle2, title: "Acesso liberado", desc: "Esta página atualiza sozinha e libera o material automaticamente." },
];

export default function PaymentPixPage() {
  const { orderId } = useParams();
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
    const interval = setInterval(fetch, 5000);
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
      <div className="min-h-[70vh] grid place-items-center bg-emerald-50 px-4 py-16" data-testid="payment-approved">
        <div className="max-w-md text-center">
          <div className="h-20 w-20 bg-emerald-500 rounded-full mx-auto grid place-items-center mb-6">
            <CheckCircle2 className="h-12 w-12 text-white" aria-hidden="true" />
          </div>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-emerald-700 mb-2">Pagamento confirmado</div>
          <h1 className="font-display text-4xl font-black tracking-tighter text-slate-900">Tudo certo!</h1>
          <p className="text-slate-600 mt-3">{order.item_type === "simulado" ? "Seu simulado" : "Sua apostila"} <strong>{order.apostila_title}</strong> foi {order.item_type === "simulado" ? "liberado" : "liberada"} e já está disponível na sua conta.</p>
          <Link to={order.item_type === "simulado" ? `/simulados/${order.simulado_id}` : "/pedidos"} className="inline-flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-bold px-8 py-4 mt-8 transition-colors rounded-md" data-testid="go-to-orders">
            {order.item_type === "simulado" ? "Fazer o simulado" : "Acessar minha apostila"} <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="pix-payment-page">
      <section className="bg-slate-900 text-white py-10 border-b border-white/10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <ol className="flex items-center gap-2 sm:gap-4 text-[10px] sm:text-xs font-mono uppercase tracking-wider mb-6" aria-label="Etapas da compra" data-testid="checkout-steps">
            <li className="flex items-center gap-2 text-slate-400"><span className="h-6 w-6 grid place-items-center bg-emerald-500 text-white"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /></span>Pedido criado</li>
            <li className="h-px w-6 sm:w-12 bg-white/20" aria-hidden="true" />
            <li className="flex items-center gap-2 text-white" aria-current="step"><span className="h-6 w-6 grid place-items-center bg-blue-700 text-white font-bold">2</span>Pagamento</li>
            <li className="h-px w-6 sm:w-12 bg-white/20" aria-hidden="true" />
            <li className="flex items-center gap-2 text-slate-400"><span className="h-6 w-6 grid place-items-center border border-white/30">3</span>Acesso liberado</li>
          </ol>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tighter">Pague com PIX e comece a estudar</h1>
          <p className="text-slate-300 mt-2">Escaneie o QR code ou copie o código. A liberação é automática.</p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 bg-white border border-slate-200 p-6 sm:p-8 rounded-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
            <div className="border border-slate-200 p-4 text-center">
              {order.pix_qr_code_base64 ? (
                <img src={`data:image/png;base64,${order.pix_qr_code_base64}`} alt="QR Code PIX" className="w-full max-w-[220px] mx-auto" data-testid="pix-qr-image" />
              ) : (
                <div className="aspect-square bg-slate-100 grid place-items-center text-slate-400 text-sm">QR code indisponível</div>
              )}
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mt-3">QR Code · Pague em segundos</div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Valor a pagar</div>
              <div className="font-display font-black text-4xl text-slate-900 leading-tight" data-testid="pix-amount">{brl(order.cash_amount ?? order.amount)}</div>
              <div className="inline-flex items-center gap-2 mt-3 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold px-3 py-1.5" data-testid="pix-waiting">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Aguardando pagamento
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              </div>

              {order.pix_copy_paste && (
                <div className="mt-5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Código PIX (copia e cola)</div>
                  <div className="bg-slate-50 border border-slate-200 p-3 font-mono text-[11px] break-all max-h-24 overflow-auto" data-testid="pix-copy-paste">{order.pix_copy_paste}</div>
                  <button onClick={copy} className="w-full bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 mt-3 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="copy-pix-button">
                    {copied ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Código copiado!</> : <><Copy className="h-4 w-4" aria-hidden="true" /> Copiar código PIX</>}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-500">
            <span>Pedido #{order.id.slice(0, 8)}</span>
            <button onClick={fetch} className="hover:text-slate-900 inline-flex items-center gap-1" data-testid="refresh-status">
              <Loader2 className="h-3 w-3" aria-hidden="true" /> Atualizar status
            </button>
          </div>
        </div>

        <aside className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="order-summary">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Resumo do pedido</div>
            <div className="font-display font-bold text-slate-900">{order.apostila_title}</div>
            {order.balance_used > 0 && <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-sm" data-testid="order-balance-used"><span className="text-slate-500">Pago com saldo</span><span className="font-bold text-emerald-600">−{brl(order.balance_used)}</span></div>}
            <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-sm"><span className="text-slate-500">{order.balance_used > 0 ? "Restante no PIX" : "Total"}</span><span className="font-bold text-slate-900">{brl(order.cash_amount ?? order.amount)}</span></div>
          </div>

          <div className="bg-white border border-slate-200 p-6 rounded-md">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-4">Como pagar</div>
            <ol className="space-y-4">
              {STEPS.map((st, i) => (
                <li key={i} className="flex gap-3" data-testid={`pix-step-${i + 1}`}>
                  <span className="h-8 w-8 bg-slate-900 text-blue-400 grid place-items-center shrink-0"><st.icon className="h-4 w-4" aria-hidden="true" /></span>
                  <div>
                    <div className="font-display font-bold text-sm text-slate-900">{st.title}</div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{st.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 p-5 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-emerald-900 leading-relaxed"><Lock className="inline h-3 w-3 mr-1" aria-hidden="true" />Pagamento processado com segurança pelo Mercado Pago. Garantia de 7 dias: não gostou, devolvemos 100%.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
