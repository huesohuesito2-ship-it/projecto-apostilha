import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Loader2, ListChecks, TrendingUp, Target } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { fmtDuration } from "@/lib/simulados";

export default function MySimuladosPage() {
  const [atts, setAtts] = useState(null);

  useEffect(() => { api.get("/me/attempts").then((r) => setAtts(r.data)).catch(() => setAtts([])); }, []);

  if (!atts) return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  const done = atts.filter((a) => a.status === "finished");
  const open = atts.filter((a) => a.status === "in_progress");
  const chart = [...done].reverse().map((a, i) => ({ n: i + 1, nota: a.score, label: new Date(a.finished_at).toLocaleDateString("pt-BR") }));
  const avg = done.length ? Math.round(done.reduce((s, a) => s + a.score, 0) / done.length) : 0;
  const best = done.length ? Math.max(...done.map((a) => a.score)) : 0;

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="my-simulados-page">
      <section className="bg-slate-950 text-white py-12 border-b-4 border-blue-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Minha conta</div>
          <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tight">Meu desempenho em simulados</h1>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[[ListChecks, "Simulados feitos", done.length], [Target, "Média de acertos", `${avg}%`], [TrendingUp, "Melhor nota", `${best}%`]].map(([I, l, v]) => (
            <div key={l} className="bg-white border border-slate-200 p-6 flex items-center gap-4 rounded-md" data-testid={`my-stat-${l}`}>
              <div className="h-12 w-12 bg-slate-900 grid place-items-center"><I className="h-5 w-5 text-blue-400" /></div>
              <div><div className="font-display font-black text-2xl text-slate-900">{v}</div><div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">{l}</div></div>
            </div>
          ))}
        </div>

        {done.length === 0 ? (
          <div className="bg-white border border-slate-200 p-12 text-center rounded-md" data-testid="my-simulados-empty">
            <p className="text-slate-600">Você ainda não finalizou nenhum simulado.</p>
            <Link to="/simulados" className="inline-block mt-5 bg-slate-900 text-white font-bold px-6 py-3 rounded-md">Ver simulados</Link>
          </div>
        ) : (
          <>
            <div className="bg-white border border-slate-200 p-6 rounded-md" data-testid="evolution-chart">
              <h2 className="font-display font-bold text-lg text-slate-900 mb-4">Evolução das notas</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ left: -10, right: 10, top: 5 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(v) => [`${v}%`, "Nota"]} />
                    <Line type="monotone" dataKey="nota" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 4, fill: "#1d4ed8", stroke: "#0f172a" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white border border-slate-200 overflow-x-auto rounded-md" data-testid="attempts-table">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[11px] font-mono uppercase tracking-wider text-slate-500 bg-slate-50 border-b border-slate-200"><th className="px-4 py-3">Simulado</th><th>Data</th><th>Nota</th><th>Acertos</th><th>Tempo</th><th></th></tr></thead>
                <tbody>
                  {done.map((a) => (
                    <tr key={a.id} className="border-b border-slate-100">
                      <td className="px-4 py-3 font-bold text-slate-900 max-w-xs">{a.simulado_title}</td>
                      <td>{new Date(a.finished_at).toLocaleDateString("pt-BR")}</td>
                      <td className="font-bold">{a.score}%</td><td>{a.correct_count}/{a.total}</td><td className="font-mono">{fmtDuration(a.duration_seconds)}</td>
                      <td className="pr-4 text-right"><Link to={`/resultado/${a.id}`} className="font-bold border-b-2 border-blue-600" data-testid={`history-link-${a.id}`}>Correção</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {open.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 p-5" data-testid="open-attempts">
            <div className="font-bold text-slate-900">Provas em andamento</div>
            {open.map((a) => <Link key={a.id} to={`/prova/${a.id}`} className="block mt-2 text-sm text-slate-700 hover:underline">{a.simulado_title} — continuar</Link>)}
          </div>
        )}
      </div>
    </div>
  );
}
