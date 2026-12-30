import React, { useEffect, useRef, useState } from "react";
import { Activity, Eye, UserPlus, ShoppingCart, BadgeCheck, Undo2, LogIn, Smartphone, Monitor, MapPin } from "lucide-react";
import { api } from "@/lib/api";

const TYPES = {
  visit: { icon: Eye, color: "text-sky-600 bg-sky-50", label: "Acesso" },
  signup: { icon: UserPlus, color: "text-violet-600 bg-violet-50", label: "Cadastro" },
  login: { icon: LogIn, color: "text-slate-600 bg-slate-100", label: "Login" },
  order_created: { icon: ShoppingCart, color: "text-blue-700 bg-blue-50", label: "Pedido" },
  refund_requested: { icon: Undo2, color: "text-red-600 bg-red-50", label: "Reembolso" },
  payment_approved: { icon: BadgeCheck, color: "text-emerald-600 bg-emerald-50", label: "Pagamento" },
};

function ago(iso, now) {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (s < 10) return "agora";
  if (s < 60) return `há ${s}s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
}

export function ActivityFeed() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ visits_24h: 0, visits_5min: 0 });
  const [filter, setFilter] = useState("all");
  const [now, setNow] = useState(Date.now());
  const [fresh, setFresh] = useState(new Set());
  const lastRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const { data } = await api.get("/admin/activity", { params: lastRef.current ? { after: lastRef.current } : { limit: 60 } });
        if (!alive) return;
        setStats({ visits_24h: data.visits_24h, visits_5min: data.visits_5min });
        if (data.items.length) {
          const isFirst = !lastRef.current;
          lastRef.current = data.items[0].created_at;
          setItems((prev) => [...data.items, ...prev].slice(0, 100));
          if (!isFirst) {
            const ids = new Set(data.items.map((i) => i.id));
            setFresh(ids);
            setTimeout(() => alive && setFresh(new Set()), 2500);
          }
        }
      } catch { /* mantém lista atual */ }
    };
    tick();
    const poll = setInterval(tick, 5000);
    const clock = setInterval(() => setNow(Date.now()), 10000);
    return () => { alive = false; clearInterval(poll); clearInterval(clock); };
  }, []);

  const shown = filter === "all" ? items : items.filter((i) => i.type === filter);
  const filters = [["all", "Tudo"], ["visit", "Acessos"], ["signup", "Cadastros"], ["order_created", "Pedidos"], ["payment_approved", "Pagamentos"], ["refund_requested", "Reembolsos"]];

  return (
    <div className="bg-white border border-slate-200 mt-6 rounded-md" data-testid="activity-feed">
      <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2"><Activity className="h-4 w-4" /> Atividade em tempo real</h3>
        </div>
        <div className="flex gap-6 text-xs font-mono uppercase tracking-wider text-slate-500">
          <span data-testid="activity-visits-5min"><b className="text-slate-900 text-base font-display">{stats.visits_5min}</b> acessos (5 min)</span>
          <span data-testid="activity-visits-24h"><b className="text-slate-900 text-base font-display">{stats.visits_24h}</b> acessos (24 h)</span>
        </div>
      </div>
      <div className="px-5 py-3 flex flex-wrap gap-2 border-b border-slate-100">
        {filters.map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} data-testid={`activity-filter-${k}`}
            className={`px-3 h-8 text-xs font-bold ${filter === k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{l}</button>
        ))}
      </div>
      <ul className="max-h-[420px] overflow-y-auto divide-y divide-slate-100" data-testid="activity-list">
        {shown.length === 0 && <li className="p-6 text-sm text-slate-500" data-testid="activity-empty">Aguardando atividade do site público…</li>}
        {shown.map((e) => {
          const t = TYPES[e.type] || TYPES.visit;
          const Icon = t.icon;
          const Dev = e.device === "mobile" ? Smartphone : Monitor;
          const text = e.type === "visit" && e.device ? `Novo acesso ${e.device}` : e.text;
          return (
            <li key={e.id} data-testid={`activity-item-${e.type}`} className={`px-5 py-3 flex items-center gap-3 transition-colors duration-700 ${fresh.has(e.id) ? "bg-blue-50" : ""}`}>
              <span className={`h-8 w-8 grid place-items-center shrink-0 ${t.color}`}><Icon className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 truncate">{text}</div>
                {(e.place || e.device) && (
                  <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                    {e.place && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.place}</span>}
                    {e.device && <span className="flex items-center gap-1"><Dev className="h-3 w-3" />{e.device}</span>}
                  </div>
                )}
              </div>
              <span className="text-xs font-mono text-slate-500 shrink-0">{ago(e.created_at, now)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
