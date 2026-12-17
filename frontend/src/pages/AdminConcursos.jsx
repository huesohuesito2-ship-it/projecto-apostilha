import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { BannerBackdrop } from "@/components/ConcursoBanner";
import { Loader2, Plus, Pencil, Trash2, Upload, ExternalLink, X, Save, Layers, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";

const inp = "w-full px-3 py-2.5 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm";
const lbl = "text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5";
const EMPTY = { name: "", description: "", banca: "", is_published: true };

function ConcursoForm({ initial, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef();
  const [pendingFile, setPendingFile] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name: form.name, description: form.description, banca: form.banca, is_published: form.is_published };
      let saved;
      if (initial.id) saved = (await api.put(`/admin/concursos/${initial.id}`, body)).data;
      else saved = (await api.post("/admin/concursos", body)).data;
      if (pendingFile) {
        const fd = new FormData();
        fd.append("file", pendingFile);
        await api.post(`/admin/concursos/${saved.id}/upload-banner`, fd, {});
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
        <div><label className={lbl} htmlFor="c-banca">Banca (opcional)</label><input id="c-banca" className={inp} value={form.banca} onChange={(e) => setForm({ ...form, banca: e.target.value })} data-testid="concurso-form-banca" /></div>
        <div><label className={lbl} htmlFor="c-desc">Descrição (opcional)</label><textarea id="c-desc" rows={3} className={inp} placeholder="Ex: Vagas para Escrivão, Delegado e Agente de Polícia." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} data-testid="concurso-form-description" /></div>
        <div>
          <label className={lbl}>Banner (JPG, PNG ou WEBP · até 6 MB · sugestão 1600×1000 · deixe o terço inferior livre: o nome do concurso aparece ali)</label>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setPendingFile(e.target.files?.[0] || null)} data-testid="concurso-form-banner-input" />
          <button type="button" onClick={() => fileRef.current.click()} className="border border-slate-300 hover:border-slate-900 px-4 py-2.5 text-sm font-bold inline-flex items-center gap-2"><Upload className="h-4 w-4" /> {pendingFile ? pendingFile.name : initial.banner_url ? "Trocar banner" : "Enviar banner"}</button>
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
        <button onClick={() => setForm({ ...EMPTY })} className="bg-slate-900 hover:bg-black text-white font-bold px-5 py-3 text-sm inline-flex items-center justify-center gap-2 shrink-0" data-testid="new-concurso-btn"><Plus className="h-4 w-4" /> Novo concurso</button>
      </div>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {list.length === 0 && <div className="text-slate-500 text-sm" data-testid="concursos-empty">Nenhum concurso cadastrado.</div>}
          {list.map((c) => (
            <article key={c.id} className="bg-white border border-slate-200 flex flex-col" data-testid={`concurso-card-${c.slug}`}>
              <div className="relative aspect-[16/8] bg-slate-900 overflow-hidden">
                <BannerBackdrop concurso={c} />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 font-display font-black text-white text-lg leading-tight">{c.name}</div>
                {!c.is_published && <span className="absolute top-3 left-3 bg-slate-900 text-white text-[10px] font-mono uppercase px-2 py-1 inline-flex items-center gap-1"><EyeOff className="h-3 w-3" /> Oculto</span>}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-500 inline-flex items-center gap-2"><Layers className="h-4 w-4 text-amber-600" /> {c.apostila_count} apostila(s){c.is_virtual && " · sem banner personalizado"}</div>
                <div className="flex flex-wrap gap-2 mt-auto">
                  <button onClick={() => onAddApostila(c.name)} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-3 py-2.5 text-xs inline-flex items-center gap-1.5" data-testid={`add-apostila-${c.slug}`}><Plus className="h-4 w-4" /> Adicionar apostila</button>
                  <button onClick={() => setForm(c)} className="border border-slate-300 hover:border-slate-900 font-bold px-3 py-2.5 text-xs inline-flex items-center gap-1.5" data-testid={`edit-concurso-${c.slug}`}><Pencil className="h-4 w-4" /> {c.is_virtual ? "Banner e descrição" : "Editar"}</button>
                  <Link to={`/concurso/${c.slug}`} target="_blank" className="border border-slate-300 hover:border-slate-900 h-10 w-10 grid place-items-center" aria-label="Ver no site" data-testid={`view-concurso-${c.slug}`}><ExternalLink className="h-4 w-4" /></Link>
                  {!c.is_virtual && c.banner_url && <button onClick={() => removeBanner(c)} className="border border-slate-300 hover:border-red-500 text-slate-600 px-3 py-2.5 text-xs font-bold" data-testid={`remove-banner-${c.slug}`}>Remover banner</button>}
                  {!c.is_virtual && <button onClick={() => remove(c)} className="border border-slate-300 hover:border-red-500 text-red-600 h-10 w-10 grid place-items-center" aria-label="Excluir" data-testid={`delete-concurso-${c.slug}`}><Trash2 className="h-4 w-4" /></button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {form && <ConcursoForm initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </div>
  );
}
