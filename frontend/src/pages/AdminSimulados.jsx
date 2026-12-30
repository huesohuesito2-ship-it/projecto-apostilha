import { useEffect, useRef, useState } from "react";
import { api, brl, formatApiError } from "@/lib/api";
import { Plus, Pencil, Trash2, Upload, Download, ListChecks, ArrowLeft, Loader2, X, Save } from "lucide-react";
import { LETTERS } from "@/lib/simulados";

const inp = "w-full px-3 py-2.5 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm rounded-md";
const lbl = "text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5";
const EMPTY = { title: "", description: "", organization: "", banca: "", role_target: "", price: 0, duration_minutes: 60, is_published: true, is_featured: false, is_demo: false };

export function SimuladosTab() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [managing, setManaging] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/admin/simulados");
    setList(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    const body = { title: form.title, description: form.description, organization: form.organization, banca: form.banca, role_target: form.role_target, is_published: form.is_published, is_featured: form.is_featured, is_demo: !!form.is_demo, price: Number(form.price) || 0, duration_minutes: Number(form.duration_minutes) || 0 };
    try {
      if (form.id) await api.put(`/admin/simulados/${form.id}`, body);
      else await api.post("/admin/simulados", body);
      setForm(null);
      load();
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    }
  };

  const remove = async (s) => {
    if (!window.confirm(`Remover "${s.title}"? Ele sai do site, mas o histórico dos alunos é preservado.`)) return;
    await api.delete(`/admin/simulados/${s.id}`);
    load();
  };

  if (managing) return <QuestionsManager sim={managing} onBack={() => { setManaging(null); load(); }} />;

  return (
    <div data-testid="admin-simulados-tab">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight text-slate-900">Simulados</h1>
          <p className="text-sm text-slate-500 mt-1">Crie simulados, cadastre questões ou importe por planilha. Preço R$ 0 = simulado gratuito.</p>
        </div>
        <button onClick={() => { setError(""); setForm({ ...EMPTY }); }} className="bg-slate-900 hover:bg-black text-white font-bold px-5 py-3 text-sm inline-flex items-center gap-2 rounded-md" data-testid="new-simulado-btn"><Plus className="h-4 w-4" /> Novo simulado</button>
      </div>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="bg-white border border-slate-200 overflow-x-auto rounded-md">
          <table className="w-full min-w-[820px] text-sm [&_th]:px-3 [&_td]:px-3">
            <thead><tr className="text-left text-[11px] font-mono uppercase tracking-wider text-slate-500 bg-slate-50 border-b border-slate-200"><th className="px-4 py-3">Simulado</th><th>Preço</th><th>Questões</th><th>Tempo</th><th>Feitos</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Nenhum simulado cadastrado.</td></tr>}
              {list.map((s) => (
                <tr key={s.id} className="border-b border-slate-100" data-testid={`admin-simulado-row-${s.id}`}>
                  <td className="px-4 py-3 max-w-sm"><div className="font-bold text-slate-900">{s.title}</div><div className="text-xs text-slate-500">{[s.organization, s.role_target].filter(Boolean).join(" · ")}</div></td>
                  <td>{s.price === 0 ? <span className="text-emerald-700 font-bold">Grátis</span> : brl(s.price)}</td>
                  <td>{s.question_count}</td><td>{s.duration_minutes ? `${s.duration_minutes} min` : "livre"}</td><td>{s.attempts_count}</td>
                  <td><span className={`text-[10px] font-mono font-bold uppercase px-2 py-1 ${s.is_published ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"} rounded-md`}>{s.is_published ? "Publicado" : "Rascunho"}</span></td>
                  <td className="pr-4 text-right whitespace-nowrap">
                    <button onClick={() => setManaging(s)} className="px-2 py-1.5 text-xs font-bold border border-slate-300 hover:border-slate-900 inline-flex items-center gap-1 mr-1 rounded-md" data-testid={`manage-questions-${s.id}`}><ListChecks className="h-3.5 w-3.5" /> Questões</button>
                    <button onClick={() => { setError(""); setForm(s); }} className="p-2 hover:bg-slate-100" aria-label="Editar" data-testid={`edit-simulado-${s.id}`}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(s)} className="p-2 hover:bg-red-50 text-red-600" aria-label="Remover" data-testid={`delete-simulado-${s.id}`}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 grid place-items-center p-4 overflow-y-auto" data-testid="simulado-form-modal">
          <form onSubmit={save} className="bg-white w-full max-w-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between"><h2 className="font-display font-bold text-xl">{form.id ? "Editar simulado" : "Novo simulado"}</h2><button type="button" onClick={() => setForm(null)} aria-label="Fechar"><X className="h-5 w-5" /></button></div>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2" data-testid="simulado-form-error">{error}</div>}
            <div><label className={lbl}>Título</label><input required className={inp} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="simulado-form-title" /></div>
            <div><label className={lbl}>Descrição</label><textarea rows={3} className={inp} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} data-testid="simulado-form-description" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className={lbl}>Concurso / órgão</label><input className={inp} value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} data-testid="simulado-form-org" /></div>
              <div><label className={lbl}>Cargo</label><input className={inp} value={form.role_target} onChange={(e) => setForm({ ...form, role_target: e.target.value })} /></div>
              <div><label className={lbl}>Banca</label><input className={inp} value={form.banca} onChange={(e) => setForm({ ...form, banca: e.target.value })} /></div>
              <div><label className={lbl}>Tempo (minutos, 0 = livre)</label><input type="number" min="0" className={inp} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} data-testid="simulado-form-duration" /></div>
              <div><label className={lbl}>Preço (R$ — 0 = grátis)</label><input type="number" min="0" step="0.01" className={inp} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} data-testid="simulado-form-price" /></div>
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} data-testid="simulado-form-published" /> Publicado</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} /> Destaque</label>
            </div>
            <button className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 inline-flex items-center justify-center gap-2" data-testid="simulado-form-save"><Save className="h-4 w-4" /> Salvar</button>
          </form>
        </div>
      )}
    </div>
  );
}

const emptyQ = () => ({ discipline: "", statement: "", options: ["", "", "", "", ""], correct: 0, explanation: "" });

function QuestionsManager({ sim, onBack }) {
  const [qs, setQs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  const load = async () => {
    const { data } = await api.get(`/admin/simulados/${sim.id}/questions`);
    setQs(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const saveQ = async (e) => {
    e.preventDefault();
    setError("");
    const correctText = form.options[form.correct];
    const options = form.options.map((o) => o.trim()).filter(Boolean);
    const correct = options.indexOf((correctText || "").trim());
    if (correct < 0) { setError("A alternativa marcada como gabarito está vazia."); return; }
    const body = { discipline: form.discipline.trim(), statement: form.statement, options, correct, explanation: form.explanation };
    try {
      if (form.id) await api.put(`/admin/questions/${form.id}`, body);
      else await api.post(`/admin/simulados/${sim.id}/questions`, body);
      setForm(null);
      load();
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    }
  };

  const removeQ = async (q) => {
    if (!window.confirm("Excluir esta questão?")) return;
    await api.delete(`/admin/questions/${q.id}`);
    load();
  };

  const importFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    setMsg(null);
    try {
      const { data } = await api.post(`/admin/simulados/${sim.id}/import`, fd);
      setMsg({ ok: data.imported > 0, text: `${data.imported} questão(ões) importada(s).${data.error_count ? ` ${data.error_count} linha(s) com erro: ${data.errors.join(" | ")}` : ""}` });
      load();
    } catch (err) {
      setMsg({ ok: false, text: formatApiError(err.response?.data?.detail) || err.message });
    }
    e.target.value = "";
  };

  const template = async () => {
    const res = await api.get("/admin/simulados-template.csv", { responseType: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(res.data);
    a.download = "modelo_simulado.csv";
    a.click();
  };

  return (
    <div data-testid="admin-questions-manager">
      <button onClick={onBack} className="text-sm text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-4" data-testid="questions-back"><ArrowLeft className="h-4 w-4" /> Voltar aos simulados</button>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div><h1 className="font-display text-2xl font-black tracking-tight text-slate-900">{sim.title}</h1><p className="text-sm text-slate-500" data-testid="questions-count">{qs.length} questão(ões)</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={template} className="border border-slate-300 hover:border-slate-900 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2 rounded-md" data-testid="download-template"><Download className="h-4 w-4" /> Modelo CSV</button>
          <button onClick={() => fileRef.current?.click()} className="border border-slate-300 hover:border-slate-900 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2 rounded-md" data-testid="import-csv-btn"><Upload className="h-4 w-4" /> Importar CSV</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={importFile} data-testid="import-csv-input" />
          <button onClick={() => { setError(""); setForm(emptyQ()); }} className="bg-slate-900 hover:bg-black text-white px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2 rounded-md" data-testid="new-question-btn"><Plus className="h-4 w-4" /> Nova questão</button>
        </div>
      </div>
      {msg && <div className={`text-sm px-4 py-3 mb-4 border ${msg.ok ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-700"}`} data-testid="import-result">{msg.text}</div>}
      <p className="text-xs text-slate-500 mb-4">CSV (separador ; ou ,): disciplina, enunciado, alternativa_a … alternativa_e, gabarito (A–E), comentario.</p>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="space-y-3">
          {qs.length === 0 && <div className="bg-white border border-slate-200 p-10 text-center text-slate-500 rounded-md">Nenhuma questão ainda.</div>}
          {qs.map((q, i) => (
            <div key={q.id} className="bg-white border border-slate-200 p-4 flex gap-4 rounded-md" data-testid={`admin-question-${i}`}>
              <div className="font-mono font-bold text-slate-400 w-8 shrink-0">{i + 1}</div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-blue-800 font-bold">{q.discipline}</div>
                <p className="text-sm text-slate-900 mt-1 line-clamp-2">{q.statement}</p>
                <div className="text-xs text-slate-500 mt-1">{q.options.length} alternativas · gabarito <strong className="text-slate-900">{LETTERS[q.correct]}</strong></div>
              </div>
              <div className="shrink-0">
                <button onClick={() => { setError(""); setForm({ ...q, options: [...q.options, ...Array(5 - q.options.length).fill("")] }); }} className="p-2 hover:bg-slate-100" aria-label="Editar questão" data-testid={`edit-question-${i}`}><Pencil className="h-4 w-4" /></button>
                <button onClick={() => removeQ(q)} className="p-2 hover:bg-red-50 text-red-600" aria-label="Excluir questão" data-testid={`delete-question-${i}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 grid place-items-center p-4 overflow-y-auto" data-testid="question-form-modal">
          <form onSubmit={saveQ} className="bg-white w-full max-w-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between"><h2 className="font-display font-bold text-xl">{form.id ? "Editar questão" : "Nova questão"}</h2><button type="button" onClick={() => setForm(null)} aria-label="Fechar"><X className="h-5 w-5" /></button></div>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2" data-testid="question-form-error">{error}</div>}
            <div><label className={lbl}>Disciplina</label><input required className={inp} value={form.discipline} onChange={(e) => setForm({ ...form, discipline: e.target.value })} data-testid="question-form-discipline" /></div>
            <div><label className={lbl}>Enunciado</label><textarea required rows={4} className={inp} value={form.statement} onChange={(e) => setForm({ ...form, statement: e.target.value })} data-testid="question-form-statement" /></div>
            <div className="space-y-2">
              <label className={lbl}>Alternativas (marque o gabarito) — mínimo 2</label>
              {form.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="radio" name="correct" checked={form.correct === i} onChange={() => setForm({ ...form, correct: i })} aria-label={`Gabarito ${LETTERS[i]}`} data-testid={`question-form-correct-${i}`} />
                  <span className="font-mono font-bold w-5">{LETTERS[i]}</span>
                  <input className={inp} value={o} onChange={(e) => { const opts = [...form.options]; opts[i] = e.target.value; setForm({ ...form, options: opts }); }} data-testid={`question-form-option-${i}`} />
                </div>
              ))}
            </div>
            <div><label className={lbl}>Comentário do gabarito</label><textarea rows={3} className={inp} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} data-testid="question-form-explanation" /></div>
            <button className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 inline-flex items-center justify-center gap-2" data-testid="question-form-save"><Save className="h-4 w-4" /> Salvar questão</button>
          </form>
        </div>
      )}
    </div>
  );
}
