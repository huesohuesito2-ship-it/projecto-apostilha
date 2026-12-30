import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Search, Loader2, ListChecks, Timer, BarChart3, Trophy } from "lucide-react";
import { SimuladoCard } from "@/components/SimuladoCard";
import { useAuth } from "@/contexts/AuthContext";

export default function SimuladosPage() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [org, setOrg] = useState("");

  useEffect(() => {
    api.get("/simulados").then((r) => setList(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

  const orgs = [...new Set(list.map((s) => s.organization).filter(Boolean))];
  const ql = q.toLowerCase();
  const filtered = list.filter((s) => (!org || s.organization === org) && (!ql || `${s.title} ${s.organization} ${s.role_target} ${s.banca}`.toLowerCase().includes(ql)));

  return (
    <div className="bg-white min-h-screen" data-testid="simulados-page">
      <section className="bg-slate-950 text-white py-16 border-b-4 border-blue-600 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Hall de simulados</div>
            <h1 className="font-display text-4xl lg:text-5xl font-black tracking-tight leading-[1.05]">Treine como se fosse o dia da prova.</h1>
            <p className="text-slate-300 mt-4 max-w-xl leading-relaxed">Simulados com cronômetro, questões de várias disciplinas, gabarito comentado, desempenho por matéria e ranking entre os alunos.</p>
            {!user && <Link to="/cadastro" className="inline-block mt-6 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 transition-colors rounded-md" data-testid="simulados-cta-register">Criar conta e fazer o simulado grátis</Link>}
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-sm">
            {[
              { i: ListChecks, t: "Questões comentadas" }, { i: Timer, t: "Cronômetro real" },
              { i: BarChart3, t: "Desempenho por matéria" }, { i: Trophy, t: "Ranking de alunos" },
            ].map((f) => (
              <div key={f.t} className="border border-white/10 bg-white/[0.03] p-4 flex items-center gap-3">
                <f.i className="h-5 w-5 text-blue-400 shrink-0" aria-hidden="true" /> <span className="font-semibold">{f.t}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative w-full md:w-80 md:shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar simulado, carreira, banca..." className="w-full pl-10 pr-4 py-3 border border-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-slate-900/10 text-sm rounded-md" data-testid="simulados-search" />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap min-w-0 flex-1 pb-1">
            <button onClick={() => setOrg("")} className={`px-4 py-2 text-xs font-bold uppercase tracking-wider ${!org ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"} rounded-md`} data-testid="simulados-filter-all">Todos</button>
            {orgs.map((o) => (
              <button key={o} onClick={() => setOrg(o)} className={`px-4 py-2 text-xs font-bold uppercase tracking-wider ${org === o ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"} rounded-md`} data-testid={`simulados-filter-${o}`}>{o}</button>
            ))}
          </div>
          {user && <Link to="/meus-simulados" className="text-sm font-bold text-slate-900 border-b-2 border-blue-600 whitespace-nowrap" data-testid="my-simulados-link">Meu desempenho</Link>}
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid place-items-center py-24"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-24 text-slate-500" data-testid="simulados-empty">Nenhum simulado encontrado.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="simulados-grid">
              {filtered.map((s) => <SimuladoCard key={s.id} s={s} testid={`simulado-card-${s.id}`} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
