import { useEffect, useState } from "react";
import { api, brl, formatApiError } from "@/lib/api";
import { Loader2, Copy, CheckCircle2, Clock } from "lucide-react";

const PRESETS = [20, 50, 100, 200];

function PixBox({ topup, onPaid }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const { data } = await api.get(`/wallet/topups/${topup.id}`);
        if (data.status === "approved") onPaid();
      } catch {}
    }, 4000);
    return () => clearInterval(t);
  }, [topup.id, onPaid]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(topup.pix_copy_paste); } catch { return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5 items-start" data-testid="topup-pix-box">
      <div className="border border-slate-200 p-3 text-center">
        {topup.pix_qr_code_base64
          ? <img src={`data:image/png;base64,${topup.pix_qr_code_base64}`} alt="QR Code PIX" className="w-full max-w-[200px] mx-auto" data-testid="topup-pix-qr" />
          : <div className="aspect-square bg-slate-100 grid place-items-center text-slate-400 text-sm">QR code indisponível</div>}
      </div>
      <div>
        <div className="text-xs font-mono uppercase tracking-wider text-slate-500">Valor a pagar</div>
        <div className="font-display font-black text-3xl text-slate-900" data-testid="topup-pix-amount">{brl(topup.amount)}</div>
        <div className="inline-flex items-center gap-2 mt-2 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold px-3 py-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Aguardando pagamento <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        </div>
        {topup.pix_copy_paste && (
          <>
            <div className="bg-slate-50 border border-slate-200 p-2 font-mono text-xs break-all max-h-20 overflow-auto mt-3" data-testid="topup-pix-code">{topup.pix_copy_paste}</div>
            <button onClick={copy} className="w-full bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 mt-2 flex items-center justify-center gap-2 transition-colors rounded-md" data-testid="topup-pix-copy">
              {copied ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Copiado!</> : <><Copy className="h-4 w-4" aria-hidden="true" /> Copiar código PIX</>}
            </button>
          </>
        )}
        <p className="text-xs text-slate-500 mt-3">O saldo entra automaticamente assim que o pagamento for confirmado.</p>
      </div>
    </div>
  );
}

export function TopupPanel({ min, max, onPaid, onClose }) {
  const [amount, setAmount] = useState("50");
  const [method, setMethod] = useState("pix");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [topup, setTopup] = useState(null);

  const value = parseFloat(String(amount).replace(",", "."));

  const submit = async () => {
    setError("");
    if (!(value >= min && value <= max)) { setError(`Informe um valor entre ${brl(min)} e ${brl(max)}.`); return; }
    setBusy(true);
    try {
      const { data } = await api.post("/wallet/topups", { amount: value, payment_method: method });
      if (data.mp_error) { setError(`Não foi possível processar agora: ${data.mp_error}`); setBusy(false); return; }
      if (method === "card" && data.checkout_url) { window.location.href = data.checkout_url; return; }
      setTopup(data);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
    }
    setBusy(false);
  };

  return (
    <section className="bg-white border-2 border-blue-700 p-6 sm:p-8" data-testid="topup-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500">Adicionar saldo</div>
          <h2 className="font-display font-black text-xl text-slate-900 tracking-tight">Antecipe o pagamento das próximas compras</h2>
        </div>
        <button onClick={onClose} className="text-sm text-slate-500 hover:text-slate-900 font-semibold" data-testid="topup-close">Fechar</button>
      </div>

      {topup ? <PixBox topup={topup} onPaid={onPaid} /> : (
        <>
          <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-5 mb-2">Valor</div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p} onClick={() => setAmount(String(p))} className={`px-4 py-2 border text-sm font-bold transition-colors ${Number(amount) === p ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 text-slate-700 hover:border-blue-700"} rounded-md`} data-testid={`topup-preset-${p}`}>{brl(p)}</button>
            ))}
            <input type="number" inputMode="decimal" min={min} max={max} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Outro valor" className="w-32 px-3 py-2 border border-slate-300 focus:border-blue-600 focus:outline-none text-sm font-mono rounded-md" data-testid="topup-amount-input" />
          </div>
          <div className="text-xs text-slate-500 mt-1">Mínimo {brl(min)} · máximo {brl(max)}</div>

          <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mt-5 mb-2">Forma de pagamento</div>
          <div className="grid grid-cols-2 gap-3 max-w-md" role="radiogroup" aria-label="Forma de pagamento">
            {[["pix", "PIX", "Saldo imediato"], ["card", "Cartão", "Parcele no cartão (condições do Mercado Pago)"]].map(([v, t, d]) => (
              <button key={v} role="radio" aria-checked={method === v} onClick={() => setMethod(v)} className={`p-3 border text-left transition-colors ${method === v ? "border-blue-700 bg-blue-50" : "border-slate-200 hover:border-slate-400"}`} data-testid={`topup-method-${v}`}>
                <div className="font-display font-bold text-slate-900">{t}</div><div className="text-xs text-slate-500">{d}</div>
              </button>
            ))}
          </div>

          {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-4" data-testid="topup-error">{error}</div>}

          <button onClick={submit} disabled={busy} className="mt-5 w-full sm:w-auto justify-center bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold px-8 py-4 flex items-center gap-2 transition-colors rounded-md" data-testid="topup-submit">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Processando...</> : `Adicionar ${Number.isFinite(value) ? brl(value) : ""}`}
          </button>
        </>
      )}
    </section>
  );
}
