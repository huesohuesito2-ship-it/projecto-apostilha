import { useState } from "react";
import { Copy, CheckCircle2, Share2, Gift } from "lucide-react";
import { brl } from "@/lib/api";

export function ReferralCard({ wallet }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/?ref=${wallet.referral_code}`;
  const pct = Math.round(wallet.rate * 100);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); } catch { document.getElementById("ref-link")?.select(); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Estude para concursos com as apostilas da ConcursoAprova! Crie sua conta pelo meu link: ${link}`)}`;

  return (
    <section className="bg-white border border-slate-200 p-6 sm:p-8 rounded-md" data-testid="referral-card">
      <div className="flex items-center gap-3">
        <span className="h-10 w-10 shrink-0 bg-slate-900 text-blue-400 grid place-items-center"><Gift className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">Programa de indicação</div>
          <h2 className="font-display font-black text-xl text-slate-900 tracking-tight">Ganhe {pct}% de tudo que seus indicados comprarem</h2>
        </div>
      </div>
      <p className="text-sm text-slate-600 mt-3 leading-relaxed">
        Compartilhe seu link. Quando alguém criar a conta por ele e comprar, {pct}% do valor pago em dinheiro (PIX ou cartão) vira saldo para você usar em novas compras. O saldo não pode ser sacado.
      </p>

      <label htmlFor="ref-link" className="block text-[10px] font-mono uppercase tracking-wider text-slate-500 mt-5 mb-2">Seu link de indicação</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input id="ref-link" readOnly value={link} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 px-3 py-3 border border-slate-300 bg-slate-50 font-mono text-xs text-slate-800" data-testid="referral-link-input" />
        <button onClick={copy} className="bg-slate-900 hover:bg-black text-white font-bold px-5 py-3 text-sm flex items-center justify-center gap-2 transition-colors rounded-md" data-testid="referral-copy-button">
          {copied ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Copiado!</> : <><Copy className="h-4 w-4" aria-hidden="true" /> Copiar link</>}
        </button>
        <a href={whatsapp} target="_blank" rel="noreferrer" className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-5 py-3 text-sm flex items-center justify-center gap-2 transition-colors rounded-md" data-testid="referral-whatsapp-button">
          <Share2 className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      </div>
      <div className="text-xs text-slate-500 mt-2 font-mono">Código: <strong className="text-slate-900" data-testid="referral-code">{wallet.referral_code}</strong></div>

      <dl className="grid grid-cols-3 gap-3 mt-6">
        {[["Cadastros", wallet.referred_count, "referral-stat-signups"], ["Compraram", wallet.buyers_count, "referral-stat-buyers"], ["Ganho", brl(wallet.total_earned), "referral-stat-earned"]].map(([t, v, id]) => (
          <div key={t} className="border border-slate-200 p-3 sm:p-4">
            <dt className="text-[10px] font-mono uppercase tracking-wider text-slate-500 min-h-[2.2em] flex items-end">{t}</dt>
            <dd className="font-display font-black text-lg sm:text-2xl text-slate-900 mt-1 whitespace-nowrap" data-testid={id}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
