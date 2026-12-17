import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet } from "lucide-react";

export function BalanceToggle({ price, useBalance, setUseBalance }) {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    if (!user) return;
    api.get("/wallet/summary").then((r) => setBalance(r.data.balance)).catch(() => {});
  }, [user]);

  if (!user || balance <= 0 || price <= 0) return null;
  const used = Math.min(balance, price);
  const rest = Math.max(price - used, 0);

  return (
    <div className="mb-5 border border-slate-200 bg-white p-3" data-testid="balance-toggle">
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" checked={useBalance} onChange={(e) => setUseBalance(e.target.checked)} className="mt-1 h-4 w-4 accent-slate-900" data-testid="use-balance-checkbox" />
        <span className="text-sm text-slate-800">
          <span className="font-bold flex items-center gap-1.5"><Wallet className="h-4 w-4 text-amber-600" aria-hidden="true" /> Usar meu saldo ({brl(balance)})</span>
          {useBalance && (
            <span className="block text-xs text-slate-600 mt-1" data-testid="balance-breakdown">
              {rest <= 0 ? <>Será pago <strong>totalmente com saldo</strong> ({brl(used)}).</> : <>Saldo: −{brl(used)} · restante no PIX/cartão: <strong>{brl(rest)}</strong></>}
            </span>
          )}
        </span>
      </label>
      <Link to="/saldo" className="text-xs font-semibold text-slate-500 hover:text-slate-900 underline ml-7" data-testid="balance-topup-link">Adicionar saldo</Link>
    </div>
  );
}
