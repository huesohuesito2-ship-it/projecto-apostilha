import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Loader2, Plus, Trash2, Upload, Save, ImageIcon, FileText, X, ChevronDown, Lock } from "lucide-react";
import { BADGE_OPTIONS, slugify } from "@/lib/catalog";

const NEW = "__new__";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const INFO = [
  ["banca", "Banca", "Ex: CEBRASPE"],
  ["edital_status", "Status do edital", "Ex: Previsto 2026 / Edital publicado"],
  ["prova_date", "Data prevista da prova", "Ex: Agosto/2026"],
  ["education_level", "Escolaridade", "Ex: Médio / Superior"],
];
const inp = "w-full px-3 py-2.5 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm bg-white rounded-md";
const lines = (t) => (t || "").split("\n").map((s) => s.trim()).filter(Boolean);
const nowLabel = () => { const d = new Date(); return `${MESES[d.getMonth()]}/${d.getFullYear()}`; };

function Field({ label, required, children, hint }) {
  return (
    <div>
      <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">{label}{required && <span className="text-red-600" aria-hidden="true"> *</span>}</label>
      {children}
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

function AutoField({ label, id, value, manual, onToggle, onChange, type = "text", hint }) {
  return (
    <Field label={label} hint={manual ? "Valor manual. Clique em “Voltar ao automático” para recalcular." : hint}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input type={type} value={value} readOnly={!manual} onChange={(e) => onChange(e.target.value)}
            className={inp + (manual ? "" : " bg-slate-100 text-slate-600 pr-9 cursor-not-allowed")} data-testid={`form-${id}`} />
          {!manual && <Lock className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />}
        </div>
        <button type="button" onClick={onToggle} className="border border-slate-300 hover:border-slate-900 px-3 text-xs font-bold whitespace-nowrap" data-testid={`form-${id}-toggle`}>
          {manual ? "Voltar ao automático" : "Editar manualmente"}
        </button>
      </div>
    </Field>
  );
}

function Upload2({ icon, title, filled, onPick, onRemove, accept, testid, children }) {
  const ref = useRef();
  return (
    <div>
      <div className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1">{icon} {title}</div>
      {children}
      <input ref={ref} type="file" accept={accept} onChange={(e) => { e.target.files?.[0] && onPick(e.target.files[0]); e.target.value = ""; }} className="hidden" data-testid={`${testid}-input`} />
      <div className="flex gap-2">
        <button type="button" onClick={() => ref.current?.click()} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold py-2 text-xs inline-flex items-center justify-center gap-2 transition-colors" data-testid={`upload-${testid}`}>
          <Upload className="h-3 w-3" /> {filled ? `Trocar ${title.toLowerCase()}` : `Enviar ${title.toLowerCase()}`}
        </button>
        {filled && (
          <button type="button" onClick={onRemove} className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2 px-3 text-xs rounded-md" data-testid={`remove-${testid}`} title={`Remover ${title.toLowerCase()}`}><Trash2 className="h-3 w-3" /></button>
        )}
      </div>
    </div>
  );
}

export default function ApostilaForm({ initial, onClose, onSaved, onAddAnother }) {
  const isEdit = !!initial.id;
  const [form, setForm] = useState({
    ...initial,
    summary_text: (initial.summary || []).join("\n"),
    bonus_items_text: (initial.bonus_items || []).join("\n"),
    differentials_text: (initial.differentials || []).join("\n"),
    info_custom: !!initial.info_custom,
    manual_fields: initial.manual_fields
      || (isEdit && initial.modules_count > 0 && initial.modules_count !== (initial.summary || []).length ? ["modules_count"] : []),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState(initial.id || null);
  const [concursos, setConcursos] = useState([]);
  const [isNewConcurso, setIsNewConcurso] = useState(false);
  const [newInfo, setNewInfo] = useState({ banca: "", edital_status: "", prova_date: "", education_level: "" });
  const [coverUrl, setCoverUrl] = useState(initial.cover_url);
  const [pdfName, setPdfName] = useState(initial.pdf_filename);
  const [pendingCover, setPendingCover] = useState(null);
  const [pendingPdf, setPendingPdf] = useState(null);
  const mediaRef = useRef();
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get("/admin/concursos").then((r) => setConcursos(r.data)).catch(() => {});
    if (!initial.id && initial.bonus_items === undefined) {
      api.get("/admin/settings/apostila-defaults").then((r) => {
        setForm((f) => ({
          ...f,
          bonus_items_text: f.bonus_items_text || (r.data.bonus_items || []).join("\n"),
          differentials_text: f.differentials_text || (r.data.differentials || []).join("\n"),
        }));
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const names = useMemo(() => {
    const n = concursos.map((c) => c.name);
    if (form.organization && !isNewConcurso && !n.includes(form.organization)) n.push(form.organization);
    return n;
  }, [concursos, form.organization, isNewConcurso]);
  const concurso = concursos.find((c) => c.name === form.organization);
  const manual = form.manual_fields || [];
  const isManual = (k) => manual.includes(k);
  const toggleManual = (k) => set("manual_fields", isManual(k) ? manual.filter((x) => x !== k) : [...manual, k]);
  const modulesAuto = lines(form.summary_text).length;

  const pickConcurso = (v) => {
    if (v === NEW) { setIsNewConcurso(true); setForm((f) => ({ ...f, organization: "", info_custom: false })); return; }
    setIsNewConcurso(false);
    setForm((f) => ({ ...f, organization: v, info_custom: false }));
  };
  const customize = () => setForm((f) => ({
    ...f, info_custom: true,
    ...Object.fromEntries(INFO.map(([k]) => [k, f[k] || concurso?.[k] || ""])),
  }));
  const inheritAgain = () => set("info_custom", false);

  const uploadPdf = async (file, id = savedId) => {
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await api.post(`/admin/apostilas/${id}/upload-pdf`, fd);
    setPdfName(data.pdf_filename);
    setForm((f) => ({ ...f, pdf_filename: data.pdf_filename, pages: data.pages ?? f.pages }));
  };
  const uploadCover = async (file, id = savedId) => {
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await api.post(`/admin/apostilas/${id}/upload-cover`, fd);
    setCoverUrl(data.cover_url);
    setForm((f) => ({ ...f, cover_url: data.cover_url }));
  };
  const pickPdf = async (file) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) { setError("O arquivo da apostila deve ser um PDF."); return; }
    setError("");
    if (!savedId) { setPendingPdf(file); return; }
    try { await uploadPdf(file); } catch (e) { setError(formatApiError(e.response?.data?.detail) || e.message); }
  };
  const pickCover = async (file) => {
    setError("");
    if (!savedId) { setPendingCover(file); return; }
    try { await uploadCover(file); } catch (e) { setError(formatApiError(e.response?.data?.detail) || e.message); }
  };
  const removePdf = async () => {
    if (!savedId) { setPendingPdf(null); return; }
    if (!window.confirm("Remover o PDF desta apostila? Os clientes deixam de poder baixar até você subir um novo.")) return;
    await api.delete(`/admin/apostilas/${savedId}/pdf`);
    setPdfName(null);
    set("pdf_filename", null);
  };
  const removeCover = async () => {
    if (!savedId) { setPendingCover(null); return; }
    if (!window.confirm("Remover a capa desta apostila? Voltará a usar a capa gerada automaticamente.")) return;
    await api.delete(`/admin/apostilas/${savedId}/cover`);
    setCoverUrl(null);
    set("cover_url", null);
  };

  const missing = () => {
    const m = [];
    if (!form.title?.trim()) m.push("Título");
    if (!form.organization?.trim()) m.push("Concurso");
    if (!form.role_target?.trim()) m.push("Cargo");
    if (form.price === "" || form.price == null || isNaN(parseFloat(form.price))) m.push("Preço");
    return m;
  };

  const save = async (another = false) => {
    const m = missing();
    if (m.length) { setError(`Preencha os campos obrigatórios: ${m.join(", ")}.`); return; }
    setSaving(true);
    setError("");
    let createdId = null;
    try {
      if (isNewConcurso) {
        await api.post("/admin/concursos", { name: form.organization, ...newInfo, is_published: true });
        setIsNewConcurso(false);
        api.get("/admin/concursos").then((r) => setConcursos(r.data)).catch(() => {});
      }
      const payload = {
        title: form.title, subtitle: form.subtitle || "", organization: form.organization, role_target: form.role_target,
        description: form.description || "",
        summary: lines(form.summary_text),
        pages: parseInt(form.pages) || 0,
        price: parseFloat(form.price) || 0,
        is_published: !!form.is_published, is_featured: !!form.is_featured, is_pinned: !!form.is_pinned,
        pin_order: parseInt(form.pin_order) || 0, badge: form.badge || "",
        original_price: form.original_price === "" || form.original_price == null ? null : parseFloat(form.original_price),
        org_slug: form.org_slug || "", role_slug: form.role_slug || "",
        cover_url: form.cover_url, pdf_filename: form.pdf_filename,
        info_custom: !!form.info_custom && !isNewConcurso,
        banca: form.banca || "", edital_status: form.edital_status || "", prova_date: form.prova_date || "",
        education_level: form.education_level || "",
        salary: parseFloat(form.salary) || 0, vacancies: parseInt(form.vacancies) || 0,
        workload_hours: parseInt(form.workload_hours) || 0,
        modules_count: isManual("modules_count") ? parseInt(form.modules_count) || 0 : 0,
        last_update: isManual("last_update") ? form.last_update || "" : "",
        manual_fields: manual,
        bonus_items: lines(form.bonus_items_text), differentials: lines(form.differentials_text),
      };
      let res;
      if (savedId) {
        res = await api.put(`/admin/apostilas/${savedId}`, payload);
      } else {
        res = await api.post("/admin/apostilas", payload);
        createdId = res.data.id;
        setSavedId(createdId);
      }
      let data = res.data;
      const id = data.id;
      const uploadErrors = [];
      if (pendingPdf) {
        try { await uploadPdf(pendingPdf, id); setPendingPdf(null); } catch (e) { uploadErrors.push(`PDF: ${formatApiError(e.response?.data?.detail) || e.message}`); }
      }
      if (pendingCover) {
        try { await uploadCover(pendingCover, id); setPendingCover(null); } catch (e) { uploadErrors.push(`Capa: ${formatApiError(e.response?.data?.detail) || e.message}`); }
      }
      if (pendingPdf || pendingCover) data = (await api.get("/admin/apostilas")).data.find((a) => a.id === id) || data;
      setForm((f) => ({
        ...f, org_slug: data.org_slug, role_slug: data.role_slug, pages: data.pages ?? f.pages, modules_count: data.modules_count,
        last_update: data.last_update, info_custom: !!data.info_custom,
        ...Object.fromEntries(INFO.map(([k]) => [k, data[k] || ""])),
      }));
      onSaved?.(data);
      if (uploadErrors.length) {
        setError(`Apostila salva, mas houve erro no envio — ${uploadErrors.join(" · ")}. Tente enviar de novo na seção Mídia.`);
        setTimeout(() => mediaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
      } else if (another) onAddAnother?.(data);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
    } finally {
      setSaving(false);
    }
    return createdId;
  };

  const coverPreview = useMemo(() => (pendingCover ? URL.createObjectURL(pendingCover) : null), [pendingCover]);
  const showInfoInputs = isNewConcurso || form.info_custom;
  const infoVal = (k) => (isNewConcurso ? newInfo[k] : form[k] || "");
  const infoSet = (k, v) => (isNewConcurso ? setNewInfo((n) => ({ ...n, [k]: v })) : set(k, v));

  return (
    <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4 overflow-auto" data-testid="apostila-form">
      <div className="bg-white max-w-3xl w-full max-h-[90vh] overflow-auto pb-0">
        <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="font-display font-black text-xl text-slate-900">{savedId ? "Editar apostila" : "Nova apostila"}</h2>
          <button onClick={onClose} aria-label="Fechar" className="text-slate-500 hover:text-slate-900" data-testid="close-form"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3" data-testid="form-error">{error}</div>}

          <Field label="Título" required><input type="text" value={form.title} onChange={(e) => set("title", e.target.value)} className={inp} data-testid="form-title" /></Field>
          <Field label="Subtítulo (opcional)"><input type="text" value={form.subtitle || ""} onChange={(e) => set("subtitle", e.target.value)} className={inp} data-testid="form-subtitle" /></Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Concurso" required>
              <select value={isNewConcurso ? NEW : form.organization} onChange={(e) => pickConcurso(e.target.value)} className={inp} data-testid="form-organization">
                <option value="" disabled>Selecione o concurso…</option>
                {names.map((n) => <option key={n} value={n}>{n}</option>)}
                <option value={NEW}>＋ Criar novo concurso…</option>
              </select>
            </Field>
            <Field label="Cargo (Ex: Soldado)" required><input type="text" value={form.role_target} onChange={(e) => set("role_target", e.target.value)} className={inp} data-testid="form-role" /></Field>
          </div>

          {isNewConcurso && (
            <Field label="Nome do novo concurso" required>
              <input type="text" value={form.organization} onChange={(e) => set("organization", e.target.value)} placeholder="Ex: Polícia Civil de Pernambuco" className={inp} data-testid="form-new-concurso-name" />
            </Field>
          )}

          {(isNewConcurso || concurso) && (
            <div className="border border-slate-200 bg-slate-50 p-4" data-testid="concurso-info-box">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-600">
                  {isNewConcurso ? "Dados do novo concurso" : form.info_custom ? "Dados personalizados desta apostila" : "Herdado do concurso"}
                </div>
                {!isNewConcurso && !form.info_custom && (
                  <button type="button" onClick={customize} className="text-xs font-bold underline hover:text-blue-800" data-testid="customize-info">Personalizar para esta apostila</button>
                )}
                {!isNewConcurso && form.info_custom && (
                  <button type="button" onClick={inheritAgain} className="text-xs font-bold underline hover:text-blue-800" data-testid="inherit-info">Voltar a herdar do concurso</button>
                )}
              </div>
              {showInfoInputs ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {INFO.map(([k, label, ph]) => (
                    <Field key={k} label={label}><input type="text" value={infoVal(k)} onChange={(e) => infoSet(k, e.target.value)} placeholder={ph} className={inp} data-testid={`form-${k.replace("_", "-")}`} /></Field>
                  ))}
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm" data-testid="inherited-info">
                  {INFO.map(([k, label]) => (
                    <div key={k}><dt className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{label}</dt><dd className="font-semibold text-slate-800">{concurso?.[k] || <span className="text-slate-400 font-normal">não informado</span>}</dd></div>
                  ))}
                </dl>
              )}
              {!isNewConcurso && !form.info_custom && <p className="text-[11px] text-slate-500 mt-3">Edite estes dados na aba Concursos → Editar para valer em todas as apostilas.</p>}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Preço (R$)" required><input type="number" step="0.01" min="0" value={form.price} onChange={(e) => set("price", e.target.value)} className={inp} data-testid="form-price" /></Field>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-slate-700 pb-2.5" data-testid="form-published-label">
                <input type="checkbox" checked={!!form.is_published} onChange={(e) => set("is_published", e.target.checked)} data-testid="form-published" />
                Publicada (visível no catálogo)
              </label>
            </div>
          </div>

          <Field label="Selo da apostila (faixa no card: Lançamento, Mais vendida…)">
            <select value={form.badge || ""} onChange={(e) => set("badge", e.target.value)} className={inp} data-testid="form-badge">
              {BADGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>

          <Field label="Descrição (opcional)"><textarea rows={4} value={form.description || ""} onChange={(e) => set("description", e.target.value)} className={inp} data-testid="form-description" /></Field>
          <Field label="Sumário (1 tópico por linha)"><textarea rows={6} value={form.summary_text} onChange={(e) => set("summary_text", e.target.value)} className={inp + " font-mono text-xs"} data-testid="form-summary" /></Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-testid="auto-fields">
            <AutoField id="pages" label="Páginas" type="number" value={form.pages || 0} manual={isManual("pages")} onToggle={() => toggleManual("pages")}
              onChange={(v) => set("pages", v)} hint="Lido do PDF enviado." />
            <AutoField id="modules" label="Nº de módulos" type="number" value={isManual("modules_count") ? form.modules_count ?? 0 : modulesAuto} manual={isManual("modules_count")}
              onToggle={() => { if (!isManual("modules_count")) set("modules_count", modulesAuto); toggleManual("modules_count"); }}
              onChange={(v) => set("modules_count", v)} hint="Quantidade de linhas do Sumário." />
            <AutoField id="last-update" label="Última atualização" value={isManual("last_update") ? form.last_update || "" : nowLabel()} manual={isManual("last_update")}
              onToggle={() => { if (!isManual("last_update")) set("last_update", form.last_update || nowLabel()); toggleManual("last_update"); }}
              onChange={(v) => set("last_update", v)} hint="Mês/ano do último salvamento." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Salário inicial (R$)"><input type="number" step="0.01" value={form.salary || ""} onChange={(e) => set("salary", e.target.value)} className={inp} data-testid="form-salary" /></Field>
            <Field label="Vagas previstas"><input type="number" value={form.vacancies || ""} onChange={(e) => set("vacancies", e.target.value)} className={inp} data-testid="form-vacancies" /></Field>
            <Field label="Carga horária estudo (h)"><input type="number" value={form.workload_hours || ""} onChange={(e) => set("workload_hours", e.target.value)} className={inp} data-testid="form-workload" /></Field>
          </div>
          <Field label="Bônus incluídos (1 por linha)" hint="Já vem com o texto padrão de Configurações; edite só se quiser."><textarea rows={4} value={form.bonus_items_text || ""} onChange={(e) => set("bonus_items_text", e.target.value)} className={inp + " font-mono text-xs"} data-testid="form-bonus" /></Field>
          <Field label="Diferenciais (1 por linha)" hint="Já vem com o texto padrão de Configurações; edite só se quiser."><textarea rows={4} value={form.differentials_text || ""} onChange={(e) => set("differentials_text", e.target.value)} className={inp + " font-mono text-xs"} data-testid="form-differentials" /></Field>

          <div className="border-t border-slate-200 pt-4" ref={mediaRef} data-testid="media-section">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Mídia</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Upload2 icon={<ImageIcon className="h-4 w-4" />} title="Capa" accept="image/*" testid="cover" filled={!!(coverUrl || pendingCover)} onPick={pickCover} onRemove={removeCover}>
                {coverPreview || coverUrl
                  ? <img src={coverPreview || `${process.env.REACT_APP_BACKEND_URL}${coverUrl}`} alt="Capa da apostila" className="w-full aspect-[3/2] object-cover border border-slate-200 mb-2" />
                  : <div className="aspect-[3/2] bg-slate-100 grid place-items-center text-slate-400 text-xs mb-2">Sem capa</div>}
                {pendingCover && <p className="text-[11px] text-blue-800 mb-2" data-testid="pending-cover">Será enviada ao criar: {pendingCover.name}</p>}
              </Upload2>
              <Upload2 icon={<FileText className="h-4 w-4" />} title="PDF" accept="application/pdf" testid="pdf" filled={!!(pdfName || pendingPdf)} onPick={pickPdf} onRemove={removePdf}>
                <div className={`aspect-[3/2] border ${pdfName ? "border-emerald-200 bg-emerald-50" : pendingPdf ? "border-blue-200 bg-blue-50" : "bg-slate-100 border-slate-200"} grid place-items-center text-xs mb-2 px-3 text-center`}>
                  {pdfName ? <span className="text-emerald-700 font-bold font-mono break-all">✓ {pdfName}</span>
                    : pendingPdf ? <span className="text-blue-800 font-bold font-mono break-all" data-testid="pending-pdf">{pendingPdf.name}<br /><span className="font-normal">será enviado ao criar</span></span>
                    : <span className="text-slate-400">Nenhum PDF</span>}
                </div>
              </Upload2>
            </div>
            <p className="text-xs text-slate-500 mt-2">O edital agora é cadastrado no concurso (aba Concursos) e aparece grátis em todas as apostilas dele.</p>
          </div>

          <details className="border border-blue-200 bg-blue-50/50 group" data-testid="advanced-section">
            <summary className="cursor-pointer select-none px-4 py-3 flex items-center justify-between text-xs font-mono uppercase tracking-[0.2em] text-slate-700 font-bold" data-testid="advanced-toggle">
              Avançado <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="p-4 pt-0 space-y-4" data-testid="merch-section">
              <div className="grid grid-cols-1 gap-4">
                <Field label="Preço “de” (riscado, opcional)"><input type="number" step="0.01" value={form.original_price ?? ""} onChange={(e) => set("original_price", e.target.value)} placeholder="Deve ser maior que o preço" className={inp} data-testid="form-original-price" /></Field>
              </div>
              {parseFloat(form.original_price) > 0 && parseFloat(form.original_price) <= parseFloat(form.price) && (
                <p className="text-xs text-red-600" data-testid="original-price-warning">O preço “de” precisa ser maior que o preço atual.</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <label className="flex items-center gap-2 text-sm text-slate-800 font-semibold">
                  <input type="checkbox" checked={!!form.is_pinned} onChange={(e) => set("is_pinned", e.target.checked)} data-testid="form-pinned" /> Fixar no topo da página inicial
                </label>
                <Field label="Posição entre as fixadas (1 = primeira)"><input type="number" min="0" value={form.pin_order || ""} onChange={(e) => set("pin_order", e.target.value)} disabled={!form.is_pinned} className={inp} data-testid="form-pin-order" /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={!!form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} data-testid="form-featured" /> Destaque (aparece na seção de destaques)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Endereço: concurso"><input type="text" value={form.org_slug || ""} onChange={(e) => set("org_slug", slugify(e.target.value))} placeholder={slugify(form.organization) || "pm-go"} className={inp + " font-mono"} data-testid="form-org-slug" /></Field>
                <Field label="Endereço: cargo"><input type="text" value={form.role_slug || ""} onChange={(e) => set("role_slug", slugify(e.target.value))} placeholder={slugify(form.role_target) || "soldado"} className={inp + " font-mono"} data-testid="form-role-slug" /></Field>
              </div>
              <p className="text-xs text-slate-600" data-testid="form-url-preview">
                Endereço do produto: <span className="font-mono font-bold">/concurso/{form.org_slug || slugify(form.organization) || "…"}/{form.role_slug || slugify(form.role_target) || "…"}</span> — gerado ao salvar; deixe em branco para o automático.
              </p>
            </div>
          </details>
        </div>

        <div className="border-t border-slate-200 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap justify-end gap-2 sm:gap-3 sticky bottom-0 bg-white">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-700 hover:text-slate-900" data-testid="cancel-form">Cancelar</button>
          {!initial.id && (
            <button onClick={() => save(true)} disabled={saving || !!savedId} className="border border-slate-900 hover:bg-slate-100 disabled:opacity-40 text-slate-900 font-bold px-3 sm:px-4 py-2 text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap" data-testid="save-and-add-another">
              <Plus className="h-4 w-4" /> Salvar e adicionar outra
            </button>
          )}
          <button onClick={() => save(false)} disabled={saving} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 sm:px-6 py-2 text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap rounded-md" data-testid="save-apostila">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savedId ? "Salvar alterações" : "Criar apostila"}
          </button>
        </div>
      </div>
    </div>
  );
}
