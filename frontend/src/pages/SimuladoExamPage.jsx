import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, Flag, ChevronLeft, ChevronRight, Timer, CheckCircle2 } from "lucide-react";
import { fmtTime, LETTERS } from "@/lib/simulados";

export default function SimuladoExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState([]);
  const [left, setLeft] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [saved, setSaved] = useState(true);
  const answersRef = useRef({});
  const markedRef = useRef([]);
  const saveTimer = useRef(null);

  useEffect(() => {
    api.get(`/attempts/${attemptId}`).then((r) => {
      if (r.data.status === "finished") { navigate(`/resultado/${attemptId}`, { replace: true }); return; }
      setData(r.data);
      setAnswers(r.data.answers || {});
      answersRef.current = r.data.answers || {};
      setMarked(r.data.marked || []);
      markedRef.current = r.data.marked || [];
      setLeft(r.data.seconds_left);
    }).catch((e) => setError(formatApiError(e.response?.data?.detail) || e.message));
  }, [attemptId, navigate]);

  const persist = useCallback(async () => {
    try {
      await api.put(`/attempts/${attemptId}/answers`, { answers: answersRef.current, marked: markedRef.current });
      setSaved(true);
    } catch { /* retry on next change */ }
  }, [attemptId]);

  const schedule = useCallback(() => {
    setSaved(false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 700);
  }, [persist]);

  const finish = useCallback(async () => {
    setFinishing(true);
    clearTimeout(saveTimer.current);
    try {
      await api.post(`/attempts/${attemptId}/finish`, { answers: answersRef.current, marked: markedRef.current });
      navigate(`/resultado/${attemptId}`, { replace: true });
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
      setFinishing(false);
    }
  }, [attemptId, navigate]);

  useEffect(() => {
    if (left === null) return undefined;
    if (left <= 0) { finish(); return undefined; }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, finish]);

  const select = (qid, i) => {
    const next = { ...answersRef.current };
    if (next[qid] === i) delete next[qid]; else next[qid] = i;
    answersRef.current = next;
    setAnswers(next);
    schedule();
  };

  const toggleMark = (qid) => {
    const next = markedRef.current.includes(qid) ? markedRef.current.filter((m) => m !== qid) : [...markedRef.current, qid];
    markedRef.current = next;
    setMarked(next);
    schedule();
  };

  useEffect(() => {
    if (!data) return undefined;
    const onKey = (e) => {
      if (confirm || e.target.tagName === "INPUT") return;
      const q = data.questions[idx];
      const k = e.key.toUpperCase();
      if (LETTERS.slice(0, q.options.length).includes(k)) select(q.id, LETTERS.indexOf(k));
      if (e.key === "ArrowRight") setIdx((i) => Math.min(i + 1, data.questions.length - 1));
      if (e.key === "ArrowLeft") setIdx((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) return <div className="min-h-screen grid place-items-center text-red-600" data-testid="exam-error">{error}</div>;
  if (!data) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  const qs = data.questions;
  const q = qs[idx];
  const answered = Object.keys(answers).length;
  const urgent = left !== null && left <= 300;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col" data-testid="exam-page">
      <header className="bg-slate-950 text-white sticky top-0 z-30 border-b-4 border-blue-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-blue-400">Prova em andamento</div>
            <div className="font-display font-bold break-words" data-testid="exam-title">{data.simulado.title}</div>
          </div>
          <div className="flex items-center gap-4">
            {left !== null && (
              <div className={`flex items-center gap-2 font-mono text-lg font-bold px-3 py-1.5 border ${urgent ? "border-red-400 text-red-300 animate-pulse" : "border-white/20"}`} data-testid="exam-timer">
                <Timer className="h-4 w-4" /> {fmtTime(left)}
              </div>
            )}
            <button onClick={() => setConfirm(true)} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-5 py-2.5 text-sm transition-colors rounded-md" data-testid="exam-finish-btn">Finalizar</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        <main className="lg:col-span-8">
          <div className="bg-white border border-slate-200 p-6 sm:p-8 rounded-md" data-testid="exam-question">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-500">Questão {idx + 1} de {qs.length} · <span className="text-blue-800 font-bold">{q.discipline}</span></div>
              <button onClick={() => toggleMark(q.id)} className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 border ${marked.includes(q.id) ? "bg-blue-50 border-blue-600 text-blue-900" : "border-slate-200 text-slate-600 hover:border-blue-700"}`} data-testid="exam-mark-btn">
                <Flag className="h-3.5 w-3.5" /> {marked.includes(q.id) ? "Marcada para revisão" : "Marcar para revisão"}
              </button>
            </div>
            <p className="text-slate-900 text-lg leading-relaxed whitespace-pre-line" data-testid="exam-statement">{q.statement}</p>
            <div className="mt-6 space-y-3" role="radiogroup">
              {q.options.map((opt, i) => {
                const on = answers[q.id] === i;
                return (
                  <button key={i} onClick={() => select(q.id, i)} role="radio" aria-checked={on}
                    className={`w-full text-left flex items-start gap-4 p-4 border-2 transition-colors ${on ? "border-blue-700 bg-blue-50" : "border-slate-200 hover:border-slate-400"}`} data-testid={`exam-option-${i}`}>
                    <span className={`h-8 w-8 shrink-0 grid place-items-center font-mono font-bold text-sm ${on ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>{LETTERS[i]}</span>
                    <span className="text-slate-800 leading-relaxed pt-1">{opt}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-8">
              <button onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0} className="inline-flex items-center gap-1 font-bold text-sm px-4 py-2.5 border border-slate-300 disabled:opacity-40 hover:border-blue-700 rounded-md" data-testid="exam-prev"><ChevronLeft className="h-4 w-4" /> Anterior</button>
              <span className="text-xs font-mono text-slate-400">{saved ? "Respostas salvas" : "Salvando..."}</span>
              <button onClick={() => setIdx(Math.min(qs.length - 1, idx + 1))} disabled={idx === qs.length - 1} className="inline-flex items-center gap-1 font-bold text-sm px-4 py-2.5 bg-slate-900 text-white disabled:opacity-40 hover:bg-black rounded-md" data-testid="exam-next">Próxima <ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </main>

        <aside className="lg:col-span-4">
          <div className="bg-white border border-slate-200 p-5 lg:sticky lg:top-24 rounded-md" data-testid="exam-palette">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-slate-900">Cartão de respostas</h2>
              <span className="text-xs font-mono text-slate-500">{answered}/{qs.length}</span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-6 gap-2 mt-4">
              {qs.map((x, i) => {
                const a = answers[x.id] !== undefined;
                const m = marked.includes(x.id);
                return (
                  <button key={x.id} onClick={() => setIdx(i)} aria-label={`Questão ${i + 1}`}
                    className={`relative h-10 font-mono text-sm font-bold border-2 ${i === idx ? "border-blue-600" : "border-transparent"} ${a ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`} data-testid={`exam-palette-${i}`}>
                    {i + 1}{m && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 bg-blue-700 rounded-full" />}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 bg-slate-900" /> Respondida</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 bg-slate-100 border border-slate-300" /> Em branco</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-blue-700 rounded-full" /> Revisar</span>
            </div>
          </div>
        </aside>
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 grid place-items-center px-4" role="dialog" aria-modal="true" data-testid="exam-confirm-modal">
          <div className="bg-white max-w-md w-full p-8 border-t-4 border-blue-600">
            <h3 className="font-display font-black text-2xl text-slate-900">Finalizar simulado?</h3>
            <p className="text-slate-600 mt-3 leading-relaxed">Você respondeu <strong>{answered}</strong> de <strong>{qs.length}</strong> questões.{qs.length - answered > 0 && <> Há <strong className="text-red-600">{qs.length - answered} em branco</strong>.</>} Depois de finalizar, não será possível alterar as respostas.</p>
            <div className="flex gap-3 mt-7">
              <button onClick={() => setConfirm(false)} className="flex-1 border border-slate-300 hover:border-blue-700 font-bold py-3" data-testid="exam-confirm-cancel">Continuar prova</button>
              <button onClick={finish} disabled={finishing} className="flex-1 bg-slate-900 hover:bg-black text-white font-bold py-3 inline-flex items-center justify-center gap-2" data-testid="exam-confirm-finish">
                {finishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Finalizar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
