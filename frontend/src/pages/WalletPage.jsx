import { useCallback, useEffect, useState } from "react";
import { api, brl } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Wallet, Plus, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { ReferralCard } from "@/components/wallet/ReferralCard";
import { TopupPanel } from "@/components/wallet/TopupPanel";

const dt = (s) => new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function Statement({ items }) {
  if (!items.length) return <div className="py-10 text-center text-sm text-slate-500" data-testid="statement-empty">Nenhuma movimentação ainda.</div>;
  return (
    <ul className="divide-y divide-slate-100" data-testid="statement-list">
      {items.map((t) => (
        <li key={t.id} className="py-3 flex items-center justify-between gap-4" data-testid={`tx-${t.kind}`}>
          <div className="flex items-center gap-3 min-w-0">
            <span className={`h-8 w-8 shrink-0 grid place-items-center ${t.amount >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-600"}`}>
              {t.amount >= 0 ? <ArrowDownLeft className="h-4 w-4" aria-hidden="true" /> : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 break-words" title={t.description}>{t.description}</div>
              <div className="text-xs text-slate-500 font-mono">{dt(t.created_at)}</div>
            </div>
          </div>
          <div className={`font-display font-bold shrink-0 ${t.amount >= 0 ? "text-emerald-600" : "text-slate-900"}`}>{t.amount >= 0 ? "+" : "−"}{brl(Math.abs(t.amount))}</div>
        </li>
      ))}
    </ul>
  );
}

function Referrals({ items }) {
  if (!items.length) return <div className="py-10 text-center text-sm text-slate-500" data-testid="referrals-empty">Ninguém se cadastrou pelo seu link ainda.</div>;
  return (
    <ul className="divide-y divide-slate-100" data-testid="referrals-list">
      {items.map((r, i) => (
        <li key={i} className="py-3 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900">{r.name}</div>
            <div className="text-xs text-slate-500 font-mono">Cadastro em {dt(r.joined_at)} · {r.purchases} {r.purchases === 1 ? "compra" : "compras"}</div>
          </div>
          <div className="font-display font-bold text-emerald-600">+{brl(r.earned)}</div>
        </li>
      ))}
    </ul>
  );
}

export default function WalletPage() {
  const { refresh } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [tab, setTab] = useState("extrato");
  const [topupOpen, setTopupOpen] = useState(false);

  const load = useCallback(async () => {
    const [w, r] = await Promise.all([api.get("/wallet"), api.get("/wallet/referrals")]);
    setWallet(w.data);
    setReferrals(r.data);
    window.dispatchEvent(new Event("wallet-updated"));
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const onPaid = useCallback(() => { setTopupOpen(false); load(); refresh(); }, [load, refresh]);

  if (!wallet) return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="wallet-page">
      <section className="bg-slate-950 text-white py-10 border-b-4 border-blue-600">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 flex items-center gap-2"><Wallet className="h-4 w-4" aria-hidden="true" /> Meu saldo</div>
            <div className="font-display font-black text-5xl sm:text-6xl tracking-tighter mt-2" data-testid="wallet-balance">{brl(wallet.balance)}</div>
            <p className="text-slate-400 text-sm mt-2 max-w-md">Use o saldo para pagar qualquer apostila ou simulado, total ou parcialmente. Não é possível sacar.</p>
          </div>
          <button onClick={() => setTopupOpen(true)} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-7 py-4 flex items-center justify-center gap-2 transition-colors rounded-md" data-testid="wallet-add-balance-button">
            <Plus className="h-5 w-5" aria-hidden="true" /> Adicionar saldo
          </button>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {topupOpen && <TopupPanel min={wallet.topup_min} max={wallet.topup_max} onPaid={onPaid} onClose={() => setTopupOpen(false)} />}
        <ReferralCard wallet={wallet} />

        <section className="bg-white border border-slate-200 p-6 sm:p-8 rounded-md">
          <div className="flex gap-6 border-b border-slate-200 mb-2" role="tablist">
            {[["extrato", "Extrato"], ["indicados", `Indicados (${referrals.length})`]].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`pb-3 text-sm font-bold border-b-2 -mb-px transition-colors ${tab === id ? "border-blue-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"}`} data-testid={`wallet-tab-${id}`}>{label}</button>
            ))}
          </div>
          {tab === "extrato" ? <Statement items={wallet.transactions} /> : <Referrals items={referrals} />}
        </section>
      </div>
    </div>
  );
}
