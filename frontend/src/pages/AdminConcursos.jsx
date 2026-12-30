import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { BannerBackdrop, BannerName } from "@/components/ConcursoBanner";
import { Loader2, Plus, Pencil, Trash2, Upload, ExternalLink, X, Save, Layers, EyeOff, FileText } from "lucide-react";
import { Link } from "react-router-dom";

const inp = "w-full px-3 py-2.5 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm rounded-md";
const lbl = "text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5";
const EMPTY = { name: "", short_name: "", description: "", banca: "", edital_status: "", prova_date: "", education_level: "", is_published: true, editais: [] };

function ConcursoForm({ initial, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef();
  const [pendingFile, setPendingFile] = useState(null);
  const editalRef = useRef();
  const [editais, setEditais] = useState(initial.editais || []);
  const [pendingEditais, setPendingEditais] = useState([]);

  const addPending = (fileList) => {
    const files = [...fileList]; // copy now: resetting input.value below empties the live FileList before the lazy state updater runs
    if (editalRef.current) editalRef.current.value = "";
    const bad = [...files].find((f) => !f.name.toLowerCase().endsWith(".pdf") || f.size > 25 * 1024 * 1024);
    if (bad) { setError(`“${bad.name}”: o edital deve ser um PDF de até 25 MB.`); return; }
    setError("");
    setPendingEditais((p) => [...p, ...files.map((f) => ({ key: `${f.name}-${f.size}-${Math.random()}`, file: f, name: f.name.replace(/\.pdf$/i, "") }))]);
  };
  const removeEdital = async (e) => {
    if (!window.confirm(`Remover o edital “${e.name}” do site?`)) return;
    try {
      await api.delete(`/admin/concursos/${initial.id}/editais/${e.id}`);
      setEditais((l) => l.filter((x) => x.id !== e.id));
    } catch (err) { setError(formatApiError(err.response?.data?.detail) || err.message); }
  };
  const renameEdital = async (e, name) => {
    const clean = name.trim();
    if (!clean || clean === e.name) return;
    try {
      await api.put(`/admin/concursos/${initial.id}/editais/${e.id}`, { name: clean });
      setEditais((l) => l.map((x) => (x.id === e.id ? { ...x, name: clean } : x)));
    } catch (err) { setError(formatApiError(err.response?.data?.detail) || err.message); }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name: form.name, short_name: form.short_name, description: form.description, banca: form.banca, edital_status: form.edital_status, prova_date: form.prova_date, education_level: form.education_level, is_published: form.is_published };
      let saved;
      if (initial.id) saved = (await api.put(`/admin/concursos/${initial.id}`, body)).data;
      else saved = (await api.post("/admin/concursos", body)).data;
      if (pendingFile) {
        const fd = new FormData();
        fd.append("file", pendingFile);
        await api.post(`/admin/concursos/${saved.id}/upload-banner`, fd, {});
      }
      for (const pe of pendingEditais) {
        const fd = new FormData();
        fd.append("file", pe.file);
        fd.append("name", pe.name);
        await api.post(`/admin/concursos/${saved.id}/editais`, fd, {});
      }
      onSaved();
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 grid place-items-center p-4 overflow-y-auto" data-testid="concurso-form-modal">
      <form onSubmit={save} className="bg-white w-full max-w-xl p-6 space-y-4 my-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-xl">{initial.id && !initial.is_virtual ? "Editar concurso" : initial.is_virtual ? "Configurar concurso" : "Novo concurso"}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="h-10 w-10 grid place-items-center"><X className="h-5 w-5" /></button>
        </div>
        {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2" data-testid="concurso-form-error">{error}</div>}
        <div><label className={lbl} htmlFor="c-name">Nome do concurso</label><input id="c-name" required className={inp + (initial.is_virtual ? " bg-slate-100" : "")} readOnly={!!initial.is_virtual} placeholder="Ex: Polícia Civil de Pernambuco" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="concurso-form-name" /></div>
        <div><label className={lbl} htmlFor="c-short">Nome curto para capas e cards (opcional)</label><input id="c-short" className={inp} maxLength={60} placeholder="Ex: Aparecida de Goiânia" value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} data-testid="concurso-form-short-name" /><p className="text-xs text-slate-500 mt-1">Se preenchido, é este nome que aparece nas capas e banners gerados automaticamente. Nas páginas, o nome completo continua aparecendo.</p></div>
        <div><label className={lbl} htmlFor="c-banca">Banca (opcional)</label><input id="c-banca" className={inp} value={form.banca} onChange={(e) => setForm({ ...form, banca: e.target.value })} data-testid="concurso-form-banca" /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-testid="concurso-form-info">
          <div><label className={lbl} htmlFor="c-status">Status do edital</label><input id="c-status" className={inp} placeholder="Ex: Previsto 2026 / Edital publicado" value={form.edital_status} onChange={(e) => setForm({ ...form, edital_status: e.target.value })} data-testid="concurso-form-edital-status" /></div>
          <div><label className={lbl} htmlFor="c-prova">Data prevista da prova</label><input id="c-prova" className={inp} placeholder="Ex: Agosto/2026" value={form.prova_date} onChange={(e) => setForm({ ...form, prova_date: e.target.value })} data-testid="concurso-form-prova-date" /></div>
          <div><label className={lbl} htmlFor="c-escol">Escolaridade</label><input id="c-escol" className={inp} placeholder="Ex: Médio / Superior" value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })} data-testid="concurso-form-education" /></div>
        </div>
        <p className="text-xs text-slate-500 -mt-2">Banca, status, data da prova e escolaridade valem para todas as apostilas do concurso (a menos que a apostila seja personalizada).</p>
        <div className="border border-sky-200 bg-sky-50/60 p-4" data-testid="concurso-editais-section">
          <div className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-1"><FileText className="h-4 w-4" /> Editais do concurso <span className="ml-2 text-[10px] font-mono uppercase tracking-wider bg-sky-600 text-white px-2 py-0.5">Grátis no site</span></div>
          <p className="text-xs text-slate-600 mb-3">Aparecem na página de todas as apostilas deste concurso, para download sem pagamento. Dê um nome a cada PDF (ex.: “Edital de Abertura”, “Edital Consolidado”).</p>
          <ul className="space-y-2 mb-3">
            {editais.map((e) => (
              <li key={e.id} className="flex items-center gap-2 bg-white border border-slate-200 p-2 rounded-md" data-testid={`edital-item-${e.id}`}>
                <FileText className="h-4 w-4 text-sky-600 shrink-0" aria-hidden="true" />
                <input defaultValue={e.name} onBlur={(ev) => renameEdital(e, ev.target.value)} aria-label="Nome do edital" className={inp + " flex-1 min-w-0"} data-testid={`edital-name-${e.id}`} />
                <span className="text-[11px] font-mono text-slate-500 hidden sm:block truncate max-w-[120px]" title={e.filename}>{e.filename}</span>
                <button type="button" onClick={() => removeEdital(e)} aria-label="Remover edital" className="h-9 w-9 grid place-items-center text-red-600 hover:bg-red-50 shrink-0" data-testid={`edital-remove-${e.id}`}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
            {pendingEditais.map((pe) => (
              <li key={pe.key} className="flex items-center gap-2 bg-blue-50 border border-blue-200 p-2" data-testid="edital-pending-item">
                <FileText className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                <input value={pe.name} onChange={(ev) => setPendingEditais((l) => l.map((x) => (x.key === pe.key ? { ...x, name: ev.target.value } : x)))} aria-label="Nome do edital" className={inp + " flex-1 min-w-0"} data-testid="edital-pending-name" />
                <span className="text-[10px] font-mono uppercase text-blue-800 shrink-0">envia ao salvar</span>
                <button type="button" onClick={() => setPendingEditais((l) => l.filter((x) => x.key !== pe.key))} aria-label="Descartar edital" className="h-9 w-9 grid place-items-center text-slate-500 hover:bg-white shrink-0"><X className="h-4 w-4" /></button>
              </li>
            ))}
            {editais.length === 0 && pendingEditais.length === 0 && <li className="text-xs text-slate-500" data-testid="concurso-editais-empty">Nenhum edital enviado.</li>}
          </ul>
          <input ref={editalRef} type="file" multiple accept="application/pdf,.pdf" className="hidden" onChange={(e) => e.target.files?.length && addPending(e.target.files)} data-testid="concurso-edital-input" />
          <button type="button" onClick={() => editalRef.current?.click()} className="bg-slate-900 hover:bg-black text-white font-bold px-4 py-2 text-xs inline-flex items-center gap-2 rounded-md" data-testid="concurso-add-edital"><Upload className="h-3 w-3" /> Adicionar edital (PDF)</button>
        </div>
        <div><label className={lbl} htmlFor="c-desc">Descrição (opcional)</label><textarea id="c-desc" rows={3} className={inp} placeholder="Ex: Vagas para Escrivão, Delegado e Agente de Polícia." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} data-testid="concurso-form-description" /></div>
        <div>
          <label className={lbl}>Banner (JPG, PNG ou WEBP · até 6 MB · sugestão 1600×1000 · deixe o terço inferior livre: o nome do concurso aparece ali)</label>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setPendingFile(e.target.files?.[0] || null)} data-testid="concurso-form-banner-input" />
          <button type="button" onClick={() => fileRef.current.click()} className="border border-slate-300 hover:border-slate-900 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2 rounded-md"><Upload className="h-4 w-4" /> {pendingFile ? pendingFile.name : initial.banner_url ? "Trocar banner" : "Enviar banner"}</button>
          {!pendingFile && !initial.banner_url && <p className="text-xs text-slate-500 mt-1">Sem banner, o site gera um visual automático com o nome do concurso.</p>}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} data-testid="concurso-form-published" /> Publicado (aparece no site)</label>
        <button disabled={busy} className="w-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold py-3 inline-flex items-center justify-center gap-2" data-testid="concurso-form-save">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
        </button>
      </form>
    </div>
  );
}

export function ConcursosTab({ onAddApostila }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);

  const load = useCallback(async () => {
    const { data } = await api.get("/admin/concursos");
    setList(data);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const removeBanner = async (c) => {
    if (c.is_virtual || !window.confirm("Remover o banner deste concurso?")) return;
    await api.delete(`/admin/concursos/${c.id}/banner`);
    load();
  };
  const remove = async (c) => {
    const msg = c.apostila_count > 0
      ? `Remover a configuração (banner e descrição) de “${c.name}”? As ${c.apostila_count} apostila(s) continuam publicadas.`
      : `Excluir o concurso “${c.name}”?`;
    if (!window.confirm(msg)) return;
    await api.delete(`/admin/concursos/${c.id}`);
    load();
  };

  return (
    <div data-testid="concursos-tab">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <p className="text-sm text-slate-600 max-w-2xl">Cada concurso vira um banner no site. Ao clicar, o aluno vê todas as apostilas (cargos) do concurso, vendidas individualmente. Para incluir uma apostila, use <strong>“Adicionar apostila”</strong> no concurso.</p>
        <button onClick={() => setForm({ ...EMPTY })} className="bg-slate-900 hover:bg-black text-white font-bold px-5 py-3 text-sm inline-flex items-center justify-center gap-2 shrink-0 rounded-md" data-testid="new-concurso-btn"><Plus className="h-4 w-4" /> Novo concurso</button>
      </div>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {list.length === 0 && <div className="text-slate-500 text-sm" data-testid="concursos-empty">Nenhum concurso cadastrado.</div>}
          {list.map((c) => (
            <article key={c.id} className="bg-white border border-slate-200 flex flex-col rounded-md" data-testid={`concurso-card-${c.slug}`}>
              <div className="relative aspect-[16/8] bg-slate-900 overflow-hidden">
                <BannerBackdrop concurso={c} />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
                <BannerName concurso={c} bottom={4} />
                {!c.is_published && <span className="absolute top-3 left-3 bg-slate-900 text-white text-[10px] font-mono uppercase px-2 py-1 inline-flex items-center gap-1"><EyeOff className="h-3 w-3" /> Oculto</span>}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-500 inline-flex items-center gap-2"><Layers className="h-4 w-4 text-blue-700" /> {c.apostila_count} apostila(s){c.is_virtual && " · sem banner personalizado"}</div>
                <div className="flex flex-wrap gap-2 mt-auto">
                  <button onClick={() => onAddApostila(c.name)} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-3 py-2.5 text-xs inline-flex items-center gap-1.5 rounded-md" data-testid={`add-apostila-${c.slug}`}><Plus className="h-4 w-4" /> Adicionar apostila</button>
                  <button onClick={() => setForm(c)} className="border border-slate-300 hover:border-slate-900 font-bold px-3 py-2.5 text-xs inline-flex items-center gap-1.5 rounded-md" data-testid={`edit-concurso-${c.slug}`}><Pencil className="h-4 w-4" /> {c.is_virtual ? "Banner e descrição" : "Editar"}</button>
                  <Link to={`/concurso/${c.slug}`} target="_blank" className="border border-slate-300 hover:border-slate-900 h-10 w-10 grid place-items-center" aria-label="Ver no site" data-testid={`view-concurso-${c.slug}`}><ExternalLink className="h-4 w-4" /></Link>
                  {!c.is_virtual && c.banner_url && <button onClick={() => removeBanner(c)} className="border border-slate-300 hover:border-red-500 text-slate-600 px-3 py-2.5 text-xs font-bold rounded-md" data-testid={`remove-banner-${c.slug}`}>Remover banner</button>}
                  {!c.is_virtual && <button onClick={() => remove(c)} className="border border-slate-300 hover:border-red-500 text-red-600 h-10 w-10 grid place-items-center" aria-label="Excluir" data-testid={`delete-concurso-${c.slug}`}><Trash2 className="h-4 w-4" /></button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {form && <ConcursoForm initial={form} onClose={() => { setForm(null); load(); }} onSaved={() => { setForm(null); load(); }} />}
    </div>
  );
}
