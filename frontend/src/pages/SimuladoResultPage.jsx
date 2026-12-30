import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, CheckCircle2, XCircle, MinusCircle, Trophy, RotateCcw } from "lucide-react";
import { fmtDuration, LETTERS } from "@/lib/simulados";

export default function SimuladoResultPage() {
  const { attemptId } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    api.get(`/attempts/${attemptId}`).then((r) => setD(r.data)).catch((e) => setError(formatApiError(e.response?.data?.detail) || e.message));
  }, [attemptId]);

  if (error) return <div className="min-h-[60vh] grid place-items-center text-red-600">{error}</div>;
  if (!d) return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (d.status !== "finished") return <div className="min-h-[60vh] grid place-items-center"><Link to={`/prova/${attemptId}`} className="bg-blue-700 text-white font-bold px-6 py-3 rounded-md">Voltar para a prova</Link></div>;

  const status = (q) => (d.answers[q.id] === undefined ? "blank" : d.answers[q.id] === q.correct ? "ok" : "wrong");
  const list = d.questions.map((q, i) => ({ q, i, st: status(q) })).filter((x) => filter === "all" || x.st === filter);
  const tone = d.score >= 70 ? "text-emerald-600" : d.score >= 50 ? "text-blue-700" : "text-red-600";
  const verdict = d.score >= 70 ? "Excelente desempenho" : d.score >= 50 ? "Bom caminho — revise os pontos fracos" : "Continue treinando — foque nas disciplinas abaixo";

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="result-page">
      <section className="bg-slate-950 text-white py-12 border-b-4 border-blue-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Resultado do simulado</div>
            <h1 className="font-display text-2xl lg:text-4xl font-black tracking-tight leading-tight">{d.simulado.title}</h1>
            <p className="text-slate-300 mt-3">{verdict}. Tempo gasto: {fmtDuration(d.duration_seconds)}.</p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link to={`/simulados/${d.simulado.id}`} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-5 py-3 inline-flex items-center gap-2 rounded-md" data-testid="result-retry"><RotateCcw className="h-4 w-4" /> Refazer / ver ranking</Link>
              <Link to="/meus-simulados" className="border border-white/25 hover:bg-white hover:text-slate-950 font-bold px-5 py-3 rounded-md" data-testid="result-history">Meu desempenho</Link>
            </div>
          </div>
          <div className="md:col-span-5 bg-white text-slate-900 p-8 text-center" data-testid="result-score-card">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500">Sua nota</div>
            <div className={`font-display font-black text-7xl mt-1 ${tone}`} data-testid="result-score">{d.score}%</div>
            <div className="grid grid-cols-3 gap-2 mt-6 text-sm">
              <div className="bg-emerald-50 py-3"><div className="font-display font-black text-xl text-emerald-700" data-testid="result-correct">{d.correct_count}</div><div className="text-[10px] font-mono uppercase text-emerald-700">Acertos</div></div>
              <div className="bg-red-50 py-3"><div className="font-display font-black text-xl text-red-700" data-testid="result-wrong">{d.wrong_count}</div><div className="text-[10px] font-mono uppercase text-red-700">Erros</div></div>
              <div className="bg-slate-100 py-3"><div className="font-display font-black text-xl text-slate-700" data-testid="result-blank">{d.blank_count}</div><div className="text-[10px] font-mono uppercase text-slate-600">Em branco</div></div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-4">
          <div className="bg-white border border-slate-200 p-6 lg:sticky lg:top-24 rounded-md" data-testid="result-disciplines">
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2"><Trophy className="h-5 w-5 text-blue-600" /> Desempenho por disciplina</h2>
            <div className="mt-5 space-y-5">
              {d.by_discipline.map((x) => {
                const pct = Math.round((100 * x.correct) / Math.max(x.total, 1));
                return (
                  <div key={x.discipline}>
                    <div className="flex justify-between text-sm"><span className="font-semibold text-slate-800">{x.discipline}</span><span className="font-mono text-slate-500">{x.correct}/{x.total} · {pct}%</span></div>
                    <div className="h-2.5 bg-slate-100 mt-1.5"><div className={`h-2.5 ${pct >= 70 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-700" : "bg-red-500"}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        <main className="lg:col-span-8">
          <div className="flex flex-wrap gap-2 mb-5" data-testid="result-filters">
            {[["all", "Todas"], ["wrong", "Erradas"], ["blank", "Em branco"], ["ok", "Certas"]].map(([v, l]) => (
              <button key={v} onClick={() => setFilter(v)} className={`px-4 py-2 text-xs font-bold uppercase tracking-wider ${filter === v ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-blue-700"} rounded-md`} data-testid={`result-filter-${v}`}>{l}</button>
            ))}
          </div>
          <div className="space-y-5">
            {list.length === 0 && <div className="text-slate-500 py-10 text-center">Nenhuma questão nesta categoria.</div>}
            {list.map(({ q, i, st }) => (
              <article key={q.id} className="bg-white border border-slate-200 p-6 rounded-md" data-testid={`result-question-${i}`}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500">Questão {i + 1} · <span className="text-blue-800 font-bold">{q.discipline}</span></div>
                  {st === "ok" && <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Correta</span>}
                  {st === "wrong" && <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700"><XCircle className="h-4 w-4" /> Incorreta</span>}
                  {st === "blank" && <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600"><MinusCircle className="h-4 w-4" /> Em branco</span>}
                </div>
                <p className="text-slate-900 leading-relaxed whitespace-pre-line">{q.statement}</p>
                <div className="mt-4 space-y-2">
                  {q.options.map((opt, oi) => {
                    const isCorrect = oi === q.correct;
                    const isMine = d.answers[q.id] === oi;
                    return (
                      <div key={oi} className={`flex items-start gap-3 p-3 border text-sm ${isCorrect ? "border-emerald-500 bg-emerald-50" : isMine ? "border-red-400 bg-red-50" : "border-slate-200"}`}>
                        <span className={`h-6 w-6 shrink-0 grid place-items-center font-mono font-bold text-xs ${isCorrect ? "bg-emerald-600 text-white" : isMine ? "bg-red-500 text-white" : "bg-slate-100 text-slate-600"}`}>{LETTERS[oi]}</span>
                        <span className="text-slate-800 pt-0.5">{opt}{isCorrect && <strong className="ml-2 text-emerald-700 text-xs">Gabarito</strong>}{isMine && !isCorrect && <strong className="ml-2 text-red-700 text-xs">Sua resposta</strong>}</span>
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <div className="mt-4 bg-slate-50 border-l-4 border-slate-900 p-4 text-sm text-slate-700 leading-relaxed" data-testid={`result-explanation-${i}`}>
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-1">Comentário</div>{q.explanation}
                  </div>
                )}
              </article>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
