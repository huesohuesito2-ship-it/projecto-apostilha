import React, { useEffect, useState, useRef } from "react";
import { api, brl, formatApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard, BookOpen, ShoppingBag, Settings, Users, LogOut, Loader2,
  Plus, Pencil, Trash2, Upload, CheckCircle2, XCircle, Save, ImageIcon, FileText, X, Tag, Star, Mail, BarChart3, Search
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { paletteFor } from "@/components/CoverArt";
import { Logo } from "@/components/Logo";
import { SimuladosTab } from "@/pages/AdminSimulados";
import { ConcursosTab } from "@/pages/AdminConcursos";
import { ListChecks, Copy, Pin, ExternalLink, Layers } from "lucide-react";
import { BADGE_OPTIONS, apostilaPath, slugify } from "@/lib/catalog";
import { ProductBadge } from "@/components/ProductBadge";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "concursos", label: "Concursos", icon: Layers },
  { id: "apostilas", label: "Apostilas", icon: BookOpen },
  { id: "simulados", label: "Simulados", icon: ListChecks },
  { id: "orders", label: "Pedidos", icon: ShoppingBag },
  { id: "coupons", label: "Cupons", icon: Tag },
  { id: "reviews", label: "Avaliações", icon: Star },
  { id: "users", label: "Usuários", icon: Users },
  { id: "config", label: "Mercado Pago", icon: Settings },
  { id: "email", label: "Email", icon: Mail },
];

export default function AdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("dashboard");
  const [prefillOrg, setPrefillOrg] = useState(null);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex" data-testid="admin-page">
      {/* SIDEBAR */}
      <aside className="hidden md:flex w-64 bg-slate-900 text-white flex-col">
        <div className="p-6 border-b border-white/10">
          <Link to="/" className="flex items-center gap-3">
            <img src="/brand/logo.png" alt="ConcursoAprova" className="h-14 w-14 object-contain" style={{ filter: "brightness(0) invert(1)" }} />
            <div>
              <div className="font-display font-black tracking-tight text-white text-lg">Admin</div>
              <div className="text-[10px] font-mono uppercase tracking-[0.15em] text-slate-400">ConcursoAprova</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-bold transition-colors ${tab === t.id ? "bg-amber-400 text-slate-900" : "text-slate-300 hover:bg-white/5"}`}
              data-testid={`tab-${t.id}`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="text-xs text-slate-400 mb-2 font-mono uppercase tracking-wider">{user?.email}</div>
          <button onClick={handleLogout} className="w-full flex items-center gap-2 text-sm text-red-400 hover:text-red-300" data-testid="admin-logout">
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </aside>

      {/* MOBILE TABS */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-white/10 flex z-30">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-label={t.label} data-testid={`mobile-tab-${t.id}`} className={`flex-1 py-3 grid place-items-center ${tab === t.id ? "text-amber-400" : "text-slate-400"}`}>
            <t.icon className="h-5 w-5" />
          </button>
        ))}
      </div>

      {/* MAIN */}
      <main className="flex-1 overflow-auto pb-20 md:pb-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 flex items-center justify-between">
          <h1 className="font-display font-black text-2xl tracking-tight text-slate-900 capitalize">{TABS.find(t => t.id === tab)?.label}</h1>
          <div className="hidden md:block text-xs font-mono uppercase tracking-wider text-slate-500">{user?.email}</div>
          <button onClick={handleLogout} className="md:hidden inline-flex items-center gap-1.5 text-sm font-bold text-red-600" data-testid="admin-logout-mobile">
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </header>
        <div className="p-4 sm:p-6">
          {tab === "dashboard" && <DashboardTab />}
          {tab === "concursos" && <ConcursosTab onAddApostila={(name) => { setPrefillOrg(name); setTab("apostilas"); }} />}
          {tab === "apostilas" && <ApostilasTab prefillOrg={prefillOrg} onPrefillUsed={() => setPrefillOrg(null)} />}
          {tab === "simulados" && <SimuladosTab />}
          {tab === "orders" && <OrdersTab />}
          {tab === "coupons" && <CouponsTab />}
          {tab === "reviews" && <ReviewsTab />}
          {tab === "users" && <UsersTab />}
          {tab === "config" && <ConfigTab />}
          {tab === "email" && <EmailTab />}
        </div>
      </main>
    </div>
  );
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────
function DashboardTab() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/admin/dashboard").then((r) => setData(r.data)).catch(() => {});
  }, []);
  if (!data) return <Loader2 className="h-6 w-6 animate-spin text-slate-400" />;

  const cards = [
    { label: "Faturamento total", value: brl(data.revenue), color: "text-emerald-600" },
    { label: "Pedidos aprovados", value: data.approved_orders, color: "text-slate-900" },
    { label: "Pedidos pendentes", value: data.pending_orders, color: "text-amber-600" },
    { label: "Total usuários", value: data.total_users, color: "text-slate-900" },
    { label: "Apostilas cadastradas", value: data.total_apostilas, color: "text-slate-900" },
    { label: "Total pedidos", value: data.total_orders, color: "text-slate-900" },
  ];

  return (
    <div data-testid="admin-dashboard">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cards.map((c, i) => (
          <div key={i} className="bg-white border border-slate-200 p-5" data-testid={`kpi-${i}`}>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">{c.label}</div>
            <div className={`font-display font-black text-3xl mt-2 ${c.color}`}>{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
        <div className="bg-white border border-slate-200 p-5">
          <h3 className="font-display font-bold text-lg text-slate-900 mb-4">Faturamento (últimos 7 dias)</h3>
          {data.daily_revenue?.length === 0 ? (
            <div className="text-sm text-slate-500">Sem dados ainda.</div>
          ) : (
            <div className="space-y-2">
              {data.daily_revenue.map((d, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-slate-500 w-24">{d.day}</span>
                  <div className="flex-1 bg-slate-100 h-6 relative">
                    <div className="absolute inset-y-0 left-0 bg-amber-400" style={{ width: `${Math.min(100, (d.revenue / Math.max(...data.daily_revenue.map(x => x.revenue), 1)) * 100)}%` }}></div>
                  </div>
                  <span className="text-xs font-bold text-slate-900 w-20 text-right">{brl(d.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-white border border-slate-200 p-5">
          <h3 className="font-display font-bold text-lg text-slate-900 mb-4">Apostilas mais vendidas</h3>
          {data.top_apostilas?.length === 0 ? (
            <div className="text-sm text-slate-500">Sem vendas ainda.</div>
          ) : (
            <ul className="space-y-3">
              {data.top_apostilas.map((t, i) => (
                <li key={i} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                  <div>
                    <div className="font-display font-bold text-sm text-slate-900 line-clamp-1">{t.title}</div>
                    <div className="text-xs text-slate-500 font-mono">{t.sales} venda(s)</div>
                  </div>
                  <div className="font-bold text-emerald-600 text-sm">{brl(t.revenue)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ── APOSTILAS CRUD ────────────────────────────────────────────────────────
const EMPTY_APOSTILA = {
  title: "", subtitle: "", organization: "", role_target: "", description: "",
  summary: [], pages: 0, price: 0, original_price: "", badge: "", is_pinned: false, pin_order: 0, org_slug: "", role_slug: "", is_published: true, is_featured: false, cover_url: null, pdf_filename: null,
};

function ApostilasTab({ prefillOrg, onPrefillUsed }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null = none, object = editing this
  const [showNew, setShowNew] = useState(false);
  const [search, setSearch] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [carry, setCarry] = useState({});
  const [flash, setFlash] = useState("");

  useEffect(() => {
    if (!prefillOrg) return;
    setCarry({ organization: prefillOrg });
    setEditing(null);
    setShowNew(true);
    setFormKey((k) => k + 1);
    onPrefillUsed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillOrg]);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/admin/apostilas");
    setList(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!window.confirm("Excluir esta apostila?")) return;
    await api.delete(`/admin/apostilas/${id}`);
    load();
  };

  const duplicate = async (id) => {
    try {
      const { data } = await api.post(`/admin/apostilas/${id}/duplicate`);
      await load();
      setFlash("Cópia criada como rascunho. Ajuste os dados e publique.");
      setEditing(data);
    } catch (e) {
      setFlash(formatApiError(e.response?.data?.detail) || "Erro ao duplicar");
    }
  };

  const togglePinned = async (id) => {
    await api.post(`/admin/apostilas/${id}/toggle-pinned`);
    load();
  };

  // Search activates after 2+ characters; case + accent insensitive
  const norm = (s) => (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = norm(search.trim());
  const filtered = q.length < 2
    ? list
    : list.filter((a) =>
        norm(a.title).includes(q)
        || norm(a.organization).includes(q)
        || norm(a.role_target).includes(q)
        || norm(a.banca).includes(q)
      );

  return (
    <div data-testid="apostilas-tab">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, concurso, cargo ou banca…"
            className="w-full pl-9 pr-9 py-2.5 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm bg-white"
            data-testid="search-apostilas"
            aria-label="Buscar apostilas"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label="Limpar busca" data-testid="clear-search-apostilas">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between md:justify-end gap-4">
          <p className="text-sm text-slate-600">
            {q.length >= 2 ? <><span className="font-bold">{filtered.length}</span> de {list.length}</> : <>{list.length} apostila(s)</>}
          </p>
          <button onClick={() => setShowNew(true)} className="bg-slate-900 hover:bg-black text-white font-bold px-4 py-2 text-sm inline-flex items-center gap-2 transition-colors" data-testid="new-apostila-button">
            <Plus className="h-4 w-4" /> Nova apostila
          </button>
        </div>
      </div>

      {flash && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 flex items-center justify-between" data-testid="apostilas-flash">
          <span>{flash}</span>
          <button onClick={() => setFlash("")} aria-label="Fechar aviso"><X className="h-4 w-4" /></button>
        </div>
      )}

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <>
        <div className="md:hidden space-y-3" data-testid="apostilas-cards">
          {filtered.map((a) => {
            const p = paletteFor(a.organization);
            return (
              <div key={a.id} className="bg-white border border-slate-200 p-4" style={{ borderLeft: `4px solid ${p.from}` }} data-testid={`card-${a.id}`}>
                <div className="font-bold text-slate-900 leading-snug">{a.title}</div>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-slate-700 font-mono text-xs uppercase tracking-wider">{a.organization}</span>
                  <ProductBadge badge={a.badge} />
                  {a.is_published
                    ? <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-1">Publicada</span>
                    : <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1">Rascunho</span>}
                  {a.pdf_filename ? <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700"><CheckCircle2 className="h-3 w-3" /> PDF</span> : <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400"><XCircle className="h-3 w-3" /> sem PDF</span>}
                </div>
                {a.org_slug && <div className="text-[11px] font-mono text-slate-500 mt-2 break-all">{apostilaPath(a)}</div>}
                <div className="flex items-end justify-between mt-3">
                  <div>
                    {a.original_price > a.price && <div className="text-xs text-slate-400 line-through">{brl(a.original_price)}</div>}
                    <div className="font-black text-slate-900 text-lg leading-none">{brl(a.price)}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => togglePinned(a.id)} className={`h-10 w-10 grid place-items-center ${a.is_pinned ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`} aria-label={a.is_pinned ? "Desafixar" : "Fixar no topo"} data-testid={`m-toggle-pinned-${a.id}`}><Pin className="h-4 w-4" /></button>
                    <button onClick={async () => { await api.post(`/admin/apostilas/${a.id}/toggle-featured`); load(); }} className={`h-10 w-10 grid place-items-center ${a.is_featured ? "bg-amber-400 text-slate-900" : "bg-slate-100 text-slate-500"}`} aria-label="Destacar" data-testid={`m-toggle-featured-${a.id}`}>★</button>
                    <button onClick={() => duplicate(a.id)} className="h-10 w-10 grid place-items-center bg-slate-100 text-slate-700" aria-label="Duplicar" data-testid={`m-duplicate-${a.id}`}><Copy className="h-4 w-4" /></button>
                    <button onClick={() => setEditing(a)} className="h-10 w-10 grid place-items-center bg-slate-100 text-slate-700" aria-label="Editar" data-testid={`m-edit-${a.id}`}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(a.id)} className="h-10 w-10 grid place-items-center bg-red-50 text-red-600" aria-label="Excluir" data-testid={`m-delete-${a.id}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && <div className="text-center py-10 text-slate-500 bg-white border border-slate-200">Nenhuma apostila encontrada.</div>}
        </div>
        <div className="hidden md:block bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Título</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Concurso</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Preço</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Status</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Destaque</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">PDF</th>
                <th className="text-right px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const p = paletteFor(a.organization);
                return (
                <tr key={a.id} className="border-b border-slate-100" data-testid={`row-${a.id}`} style={{ borderLeft: `4px solid ${p.from}` }}>
                  <td className="px-4 py-3 max-w-md">
                    <div className="font-bold text-slate-900">{a.title}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <ProductBadge badge={a.badge} />
                      {a.org_slug && (
                        <Link to={apostilaPath(a)} target="_blank" className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-amber-600" data-testid={`product-url-${a.id}`}>
                          {apostilaPath(a)} <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: p.from }} aria-hidden="true" />
                      <span className="text-slate-700 font-mono text-xs uppercase tracking-wider">{a.organization}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {a.original_price > a.price && <div className="text-xs text-slate-400 line-through">{brl(a.original_price)}</div>}
                    <div className="font-bold">{brl(a.price)}</div>
                  </td>
                  <td className="px-4 py-3">
                    {a.is_published
                      ? <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-1">Publicada</span>
                      : <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1">Rascunho</span>
                    }
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={async () => {
                        await api.post(`/admin/apostilas/${a.id}/toggle-featured`);
                        load();
                      }}
                      className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-2 py-1 transition-colors ${a.is_featured ? "bg-amber-400 hover:bg-amber-500 text-slate-900" : "bg-slate-100 hover:bg-amber-100 text-slate-500 hover:text-amber-700"}`}
                      data-testid={`toggle-featured-${a.id}`}
                      title={a.is_featured ? "Clique para REMOVER dos destaques" : "Clique para MARCAR como destaque"}
                    >
                      <span>★</span> {a.is_featured ? "Destaque" : "Destacar"}
                    </button>
                    <button
                      onClick={() => togglePinned(a.id)}
                      className={`mt-1 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-2 py-1 transition-colors ${a.is_pinned ? "bg-slate-900 hover:bg-black text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-500"}`}
                      data-testid={`toggle-pinned-${a.id}`}
                      title={a.is_pinned ? "Remover do topo da página inicial" : "Fixar no topo da página inicial"}
                    >
                      <Pin className="h-3 w-3" /> {a.is_pinned ? `Fixada${a.pin_order ? ` #${a.pin_order}` : ""}` : "Fixar"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    {a.pdf_filename ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-slate-300" />}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => duplicate(a.id)} className="text-slate-700 hover:text-amber-600 h-10 w-10 inline-grid place-items-center" title="Duplicar apostila" aria-label="Duplicar apostila" data-testid={`duplicate-${a.id}`}><Copy className="h-4 w-4" /></button>
                    <button onClick={() => setEditing(a)} className="text-slate-700 hover:text-amber-600 mr-3" data-testid={`edit-${a.id}`}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(a.id)} className="text-slate-700 hover:text-red-600" data-testid={`delete-${a.id}`}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="7" className="text-center py-12 text-slate-500">
                    {q.length >= 2
                      ? <>Nenhuma apostila encontrada para <span className="font-mono text-slate-900">"{search}"</span>.</>
                      : "Nenhuma apostila cadastrada."
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </>
      )}

      {(showNew || editing) && (
        <ApostilaForm
          key={formKey}
          initial={editing || { ...EMPTY_APOSTILA, ...carry }}
          onClose={() => { setShowNew(false); setEditing(null); setCarry({}); load(); }}
          onSaved={() => load()}
          onAddAnother={(saved) => {
            setCarry({ organization: saved.organization, banca: saved.banca || "", education_level: saved.education_level || "", edital_status: saved.edital_status || "", prova_date: saved.prova_date || "", last_update: saved.last_update || "" });
            setEditing(null);
            setShowNew(true);
            setFormKey((k) => k + 1);
            setFlash(`“${saved.title}” criada. Preencha a próxima apostila.`);
            load();
          }}
        />
      )}
    </div>
  );
}

function ApostilaForm({ initial, onClose, onSaved, onAddAnother }) {
  const [form, setForm] = useState({
    ...initial,
    summary_text: (initial.summary || []).join("\n"),
    bonus_items_text: (initial.bonus_items || []).join("\n"),
    differentials_text: (initial.differentials || []).join("\n"),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState(initial.id || null);
  const pdfRef = useRef();
  const coverRef = useRef();
  const [concursoNames, setConcursoNames] = useState([]);
  useEffect(() => { api.get("/admin/concursos").then((r) => setConcursoNames(r.data.map((c) => c.name))).catch(() => {}); }, []);
  const [coverUrl, setCoverUrl] = useState(initial.cover_url);
  const [pdfName, setPdfName] = useState(initial.pdf_filename);
  const editalRef = useRef();
  const [editalName, setEditalName] = useState(initial.edital_filename || null);
  const [editalBusy, setEditalBusy] = useState(false);
  const [editalError, setEditalError] = useState("");

  const set = (k, v) => setForm({ ...form, [k]: v });

  const save = async (another = false) => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title,
        subtitle: form.subtitle || "",
        organization: form.organization,
        role_target: form.role_target,
        description: form.description,
        summary: (form.summary_text || "").split("\n").map(s => s.trim()).filter(Boolean),
        pages: parseInt(form.pages) || 0,
        price: parseFloat(form.price) || 0,
        is_published: !!form.is_published,
        is_featured: !!form.is_featured,
        is_pinned: !!form.is_pinned,
        pin_order: parseInt(form.pin_order) || 0,
        badge: form.badge || "",
        original_price: form.original_price === "" || form.original_price == null ? null : parseFloat(form.original_price),
        org_slug: form.org_slug || "",
        role_slug: form.role_slug || "",
        cover_url: form.cover_url,
        pdf_filename: form.pdf_filename,
        // Concurso info
        banca: form.banca || "",
        salary: parseFloat(form.salary) || 0,
        vacancies: parseInt(form.vacancies) || 0,
        education_level: form.education_level || "",
        edital_status: form.edital_status || "",
        prova_date: form.prova_date || "",
        workload_hours: parseInt(form.workload_hours) || 0,
        modules_count: parseInt(form.modules_count) || 0,
        bonus_items: (form.bonus_items_text || "").split("\n").map(s => s.trim()).filter(Boolean),
        differentials: (form.differentials_text || "").split("\n").map(s => s.trim()).filter(Boolean),
        last_update: form.last_update || "",
      };
      let res;
      if (savedId) {
        res = await api.put(`/admin/apostilas/${savedId}`, payload);
      } else {
        res = await api.post("/admin/apostilas", payload);
        setSavedId(res.data.id);
      }
      setForm((f) => ({ ...f, org_slug: res.data.org_slug, role_slug: res.data.role_slug }));
      onSaved?.(res.data);
      if (another) onAddAnother?.(res.data);
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
    } finally {
      setSaving(false);
    }
  };

  const uploadPdf = async (file) => {
    if (!savedId) { alert("Salve a apostila primeiro."); return; }
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await api.post(`/admin/apostilas/${savedId}/upload-pdf`, fd, { headers: { "Content-Type": "multipart/form-data" } });
    setPdfName(data.pdf_filename);
    setForm({ ...form, pdf_filename: data.pdf_filename });
  };

  const uploadCover = async (file) => {
    if (!savedId) { alert("Salve a apostila primeiro."); return; }
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await api.post(`/admin/apostilas/${savedId}/upload-cover`, fd, { headers: { "Content-Type": "multipart/form-data" } });
    setCoverUrl(data.cover_url);
    setForm({ ...form, cover_url: data.cover_url });
  };

  const uploadEdital = async (file) => {
    if (!savedId) { setEditalError("Salve a apostila primeiro."); return; }
    setEditalError("");
    if (!file.name.toLowerCase().endsWith(".pdf")) { setEditalError("O edital deve ser um arquivo PDF."); return; }
    if (file.size > 25 * 1024 * 1024) { setEditalError("Arquivo acima de 25 MB."); return; }
    setEditalBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post(`/admin/apostilas/${savedId}/upload-edital`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      setEditalName(data.edital_filename);
    } catch (e) {
      setEditalError(formatApiError(e.response?.data?.detail) || e.message);
    } finally {
      setEditalBusy(false);
      if (editalRef.current) editalRef.current.value = "";
    }
  };

  const removeEdital = async () => {
    if (!savedId) return;
    if (!window.confirm("Remover o edital desta página?")) return;
    await api.delete(`/admin/apostilas/${savedId}/edital`);
    setEditalName(null);
  };

  const removePdf = async () => {
    if (!savedId) return;
    if (!window.confirm("Remover o PDF desta apostila? Os clientes deixam de poder baixar até você subir um novo.")) return;
    await api.delete(`/admin/apostilas/${savedId}/pdf`);
    setPdfName(null);
    setForm({ ...form, pdf_filename: null });
  };

  const removeCover = async () => {
    if (!savedId) return;
    if (!window.confirm("Remover a capa desta apostila? Voltará a usar a capa gerada automaticamente.")) return;
    await api.delete(`/admin/apostilas/${savedId}/cover`);
    setCoverUrl(null);
    setForm({ ...form, cover_url: null });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4 overflow-auto" data-testid="apostila-form">
      <div className="bg-white max-w-3xl w-full max-h-[90vh] overflow-auto pb-0">
        <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="font-display font-black text-xl text-slate-900">{savedId ? "Editar apostila" : "Nova apostila"}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-900" data-testid="close-form"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3" data-testid="form-error">{error}</div>}

          <Field label="Título"><input type="text" value={form.title} onChange={(e) => set("title", e.target.value)} className="input" data-testid="form-title" /></Field>
          <Field label="Subtítulo (opcional)"><input type="text" value={form.subtitle} onChange={(e) => set("subtitle", e.target.value)} className="input" data-testid="form-subtitle" /></Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Concurso (Ex: PM-GO)"><input type="text" list="concurso-names" value={form.organization} onChange={(e) => set("organization", e.target.value)} className="input" data-testid="form-organization" /><datalist id="concurso-names">{concursoNames.map((n) => <option key={n} value={n} />)}</datalist></Field>
            <Field label="Cargo (Ex: Soldado)"><input type="text" value={form.role_target} onChange={(e) => set("role_target", e.target.value)} className="input" data-testid="form-role" /></Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Páginas"><input type="number" value={form.pages} onChange={(e) => set("pages", e.target.value)} className="input" data-testid="form-pages" /></Field>
            <Field label="Preço (R$)"><input type="number" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} className="input" data-testid="form-price" /></Field>
          </div>
          <div className="border border-amber-200 bg-amber-50/50 p-4 space-y-4" data-testid="merch-section">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-600">Vitrine e promoção</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Preço “de” (riscado, opcional)"><input type="number" step="0.01" value={form.original_price ?? ""} onChange={(e) => set("original_price", e.target.value)} placeholder="Deve ser maior que o preço" className="input" data-testid="form-original-price" /></Field>
              <Field label="Selo">
                <select value={form.badge || ""} onChange={(e) => set("badge", e.target.value)} className="input" data-testid="form-badge">
                  {BADGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
            </div>
            {parseFloat(form.original_price) > 0 && parseFloat(form.original_price) <= parseFloat(form.price) && (
              <p className="text-xs text-red-600" data-testid="original-price-warning">O preço “de” precisa ser maior que o preço atual; caso contrário será ignorado.</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <label className="flex items-center gap-2 text-sm text-slate-800 font-semibold">
                <input type="checkbox" checked={!!form.is_pinned} onChange={(e) => set("is_pinned", e.target.checked)} data-testid="form-pinned" />
                Fixar no topo da página inicial
              </label>
              <Field label="Posição entre as fixadas (1 = primeira)"><input type="number" min="0" value={form.pin_order || ""} onChange={(e) => set("pin_order", e.target.value)} disabled={!form.is_pinned} className="input" data-testid="form-pin-order" /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={!!form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} data-testid="form-featured" />
              Destaque (aparece na seção de destaques)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Endereço: concurso"><input type="text" value={form.org_slug || ""} onChange={(e) => set("org_slug", slugify(e.target.value))} placeholder={slugify(form.organization) || "pm-go"} className="input font-mono" data-testid="form-org-slug" /></Field>
              <Field label="Endereço: cargo"><input type="text" value={form.role_slug || ""} onChange={(e) => set("role_slug", slugify(e.target.value))} placeholder={slugify(form.role_target) || "soldado"} className="input font-mono" data-testid="form-role-slug" /></Field>
            </div>
            <p className="text-xs text-slate-600" data-testid="form-url-preview">
              Endereço do produto: <span className="font-mono font-bold">/concurso/{form.org_slug || slugify(form.organization) || "…"}/{form.role_slug || slugify(form.role_target) || "…"}</span>
              {" "}— gerado automaticamente ao salvar; deixe em branco para o automático.
            </p>
          </div>

          <Field label="Descrição"><textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} className="input" data-testid="form-description" /></Field>
          <Field label="Sumário (1 tópico por linha)"><textarea rows={6} value={form.summary_text} onChange={(e) => set("summary_text", e.target.value)} className="input font-mono text-xs" data-testid="form-summary" /></Field>

          <label className="flex items-center gap-2 text-sm text-slate-700" data-testid="form-published-label">
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} data-testid="form-published" />
            Publicada (visível no catálogo)
          </label>

          {/* ── Concurso info ── */}
          <div className="border-t border-slate-200 pt-4">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Informações do concurso</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Banca (Ex: CEBRASPE)"><input type="text" value={form.banca || ""} onChange={(e) => set("banca", e.target.value)} className="input" data-testid="form-banca" /></Field>
              <Field label="Status do edital"><input type="text" value={form.edital_status || ""} onChange={(e) => set("edital_status", e.target.value)} placeholder="Ex: Previsto 2026 / Edital publicado" className="input" data-testid="form-edital-status" /></Field>
              <Field label="Salário inicial (R$)"><input type="number" step="0.01" value={form.salary || ""} onChange={(e) => set("salary", e.target.value)} className="input" data-testid="form-salary" /></Field>
              <Field label="Vagas previstas"><input type="number" value={form.vacancies || ""} onChange={(e) => set("vacancies", e.target.value)} className="input" data-testid="form-vacancies" /></Field>
              <Field label="Escolaridade"><input type="text" value={form.education_level || ""} onChange={(e) => set("education_level", e.target.value)} placeholder="Ex: Médio / Superior / Médio/Superior" className="input" data-testid="form-education" /></Field>
              <Field label="Data prevista da prova"><input type="text" value={form.prova_date || ""} onChange={(e) => set("prova_date", e.target.value)} placeholder="Ex: Agosto/2026" className="input" data-testid="form-prova-date" /></Field>
              <Field label="Carga horária estudo (h)"><input type="number" value={form.workload_hours || ""} onChange={(e) => set("workload_hours", e.target.value)} className="input" data-testid="form-workload" /></Field>
              <Field label="Nº de módulos"><input type="number" value={form.modules_count || ""} onChange={(e) => set("modules_count", e.target.value)} className="input" data-testid="form-modules" /></Field>
            </div>
            <Field label="Última atualização da apostila"><input type="text" value={form.last_update || ""} onChange={(e) => set("last_update", e.target.value)} placeholder="Ex: Janeiro/2026" className="input" data-testid="form-last-update" /></Field>
            <Field label="Bônus inclusos (1 por linha)"><textarea rows={4} value={form.bonus_items_text || ""} onChange={(e) => set("bonus_items_text", e.target.value)} placeholder="Mapas mentais&#10;Simulados completos&#10;Plano de estudos" className="input font-mono text-xs" data-testid="form-bonus" /></Field>
            <Field label="Diferenciais (1 por linha)"><textarea rows={4} value={form.differentials_text || ""} onChange={(e) => set("differentials_text", e.target.value)} placeholder="Conteúdo alinhado ao edital&#10;Revisado por aprovados&#10;Linguagem direta" className="input font-mono text-xs" data-testid="form-differentials" /></Field>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">Mídia</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1"><ImageIcon className="h-4 w-4" /> Capa</div>
                {coverUrl ? <img src={`${process.env.REACT_APP_BACKEND_URL}${coverUrl}`} alt="cover" className="w-full aspect-[3/2] object-cover border border-slate-200 mb-2" /> : <div className="aspect-[3/2] bg-slate-100 grid place-items-center text-slate-400 text-xs mb-2">Sem capa</div>}
                <input ref={coverRef} type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} className="hidden" data-testid="cover-input" />
                <div className="flex gap-2">
                  <button onClick={() => coverRef.current?.click()} disabled={!savedId} className="flex-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 font-bold py-2 text-xs inline-flex items-center justify-center gap-2 transition-colors" data-testid="upload-cover">
                    <Upload className="h-3 w-3" /> {coverUrl ? "Trocar capa" : "Enviar capa"}
                  </button>
                  {coverUrl && (
                    <button onClick={removeCover} disabled={!savedId} className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2 px-3 text-xs inline-flex items-center justify-center gap-1 transition-colors" data-testid="remove-cover" title="Remover capa">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1"><FileText className="h-4 w-4" /> PDF</div>
                <div className={`aspect-[3/2] border ${pdfName ? "border-emerald-200 bg-emerald-50" : "bg-slate-100 border-slate-200"} grid place-items-center text-xs mb-2 px-3 text-center`}>
                  {pdfName ? <span className="text-emerald-700 font-bold font-mono break-all">✓ {pdfName}</span> : <span className="text-slate-400">Nenhum PDF</span>}
                </div>
                <input ref={pdfRef} type="file" accept="application/pdf" onChange={(e) => e.target.files?.[0] && uploadPdf(e.target.files[0])} className="hidden" data-testid="pdf-input" />
                <div className="flex gap-2">
                  <button onClick={() => pdfRef.current?.click()} disabled={!savedId} className="flex-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 font-bold py-2 text-xs inline-flex items-center justify-center gap-2 transition-colors" data-testid="upload-pdf">
                    <Upload className="h-3 w-3" /> {pdfName ? "Trocar PDF" : "Enviar PDF"}
                  </button>
                  {pdfName && (
                    <button onClick={removePdf} disabled={!savedId} className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2 px-3 text-xs inline-flex items-center justify-center gap-1 transition-colors" data-testid="remove-pdf" title="Remover PDF">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            {!savedId && <p className="text-xs text-slate-500 mt-2">Salve a apostila primeiro para enviar capa, PDF e edital.</p>}
            <div className="mt-5 border border-sky-200 bg-sky-50/60 p-4" data-testid="edital-section">
              <div className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-1"><FileText className="h-4 w-4" /> Edital do concurso (PDF) <span className="ml-2 text-[10px] font-mono uppercase tracking-wider bg-sky-600 text-white px-2 py-0.5">Grátis no site</span></div>
              <p className="text-xs text-slate-600 mb-3">Fica disponível para qualquer visitante na página do produto, sem pagamento. Só a apostila é liberada após a compra.</p>
              <div className="flex flex-wrap items-center gap-2">
                <div className={`flex-1 min-w-[200px] border px-3 py-2 text-xs font-mono break-all ${editalName ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-bold" : "border-slate-200 bg-white text-slate-400"}`} data-testid="edital-name">
                  {editalName ? `✓ ${editalName}` : "Nenhum edital enviado"}
                </div>
                <input ref={editalRef} type="file" accept="application/pdf,.pdf" onChange={(e) => e.target.files?.[0] && uploadEdital(e.target.files[0])} className="hidden" data-testid="edital-input" />
                <button onClick={() => editalRef.current?.click()} disabled={!savedId || editalBusy} className="bg-slate-900 hover:bg-black disabled:opacity-50 text-white font-bold px-4 py-2 text-xs inline-flex items-center gap-2 transition-colors" data-testid="upload-edital">
                  {editalBusy ? <><Loader2 className="h-3 w-3 animate-spin" /> Enviando…</> : <><Upload className="h-3 w-3" /> {editalName ? "Trocar edital" : "Enviar edital"}</>}
                </button>
                {editalName && (
                  <button onClick={removeEdital} disabled={editalBusy} className="bg-red-50 hover:bg-red-100 text-red-700 font-bold py-2 px-3 text-xs transition-colors" data-testid="remove-edital" title="Remover edital"><Trash2 className="h-3 w-3" /></button>
                )}
              </div>
              {editalError && <p className="text-xs text-red-600 mt-2" data-testid="edital-error">{editalError}</p>}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap justify-end gap-2 sm:gap-3 sticky bottom-0 bg-white">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-700 hover:text-slate-900" data-testid="cancel-form">Cancelar</button>
          {!initial.id && (
            <button onClick={() => save(true)} disabled={saving || !!savedId} className="border border-slate-900 hover:bg-slate-100 disabled:opacity-40 text-slate-900 font-bold px-3 sm:px-4 py-2 text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap" data-testid="save-and-add-another">
              <Plus className="h-4 w-4" /> Salvar e adicionar outra
            </button>
          )}
          <button onClick={() => save(false)} disabled={saving} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 sm:px-6 py-2 text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap" data-testid="save-apostila">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savedId ? "Salvar alterações" : "Criar apostila"}
          </button>
        </div>
      </div>

      <style jsx>{`
        .input { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; font-size: 14px; }
        .input:focus { outline: none; border-color: #0f172a; }
      `}</style>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">{label}</label>
      {children}
    </div>
  );
}

// ── ORDERS ────────────────────────────────────────────────────────────────
function OrdersTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/admin/orders");
    setOrders(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const filtered = filter === "all" ? orders : orders.filter(o => o.status === filter);

  const approve = async (id) => { await api.post(`/admin/orders/${id}/approve`); load(); };
  const reject = async (id) => { await api.post(`/admin/orders/${id}/reject`); load(); };

  return (
    <div data-testid="orders-tab">
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { id: "all", label: "Todos" },
          { id: "pending", label: "Pendentes" },
          { id: "approved", label: "Aprovados" },
          { id: "rejected", label: "Rejeitados" },
        ].map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${filter === f.id ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}`} data-testid={`order-filter-${f.id}`}>
            {f.label}
          </button>
        ))}
      </div>
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Pedido</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Cliente</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Apostila</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Método</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Valor</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Status</th>
                <th className="text-right px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-b border-slate-100" data-testid={`order-row-${o.id}`}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">#{o.id.slice(0, 8)}</td>
                  <td className="px-4 py-3"><div className="font-bold text-slate-900">{o.user_name}</div><div className="text-xs text-slate-500">{o.user_email}</div></td>
                  <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{o.apostila_title}</td>
                  <td className="px-4 py-3 text-slate-700 uppercase text-xs font-mono">{o.payment_method}</td>
                  <td className="px-4 py-3 text-slate-900 font-bold">{brl(o.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 ${
                      o.status === "approved" ? "bg-emerald-100 text-emerald-700" :
                      o.status === "pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                    }`}>{o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {o.status !== "approved" && <button onClick={() => approve(o.id)} className="text-xs font-bold text-emerald-700 hover:text-emerald-900 mr-2 px-3 py-2.5" data-testid={`approve-${o.id}`}>Aprovar</button>}
                    {o.status !== "rejected" && <button onClick={() => reject(o.id)} className="text-xs font-bold text-red-600 hover:text-red-800 px-3 py-2.5" data-testid={`reject-${o.id}`}>Rejeitar</button>}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan="7" className="text-center py-12 text-slate-500">Nenhum pedido.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── COUPONS CRUD ──────────────────────────────────────────────────────────
const EMPTY_COUPON = { code: "", discount_type: "percent", discount_value: 10, valid_until: "", max_uses: 0, is_active: true };

function CouponsTab() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState([]);
  const [usageOpen, setUsageOpen] = useState(null); // coupon id
  const [usageData, setUsageData] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data }, { data: sum }] = await Promise.all([
      api.get("/admin/coupons"),
      api.get("/admin/coupons-summary").catch(() => ({ data: [] })),
    ]);
    setList(data);
    setSummary(sum || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openUsage = async (coupon) => {
    if (usageOpen === coupon.id) {
      setUsageOpen(null);
      setUsageData(null);
      return;
    }
    setUsageOpen(coupon.id);
    setUsageData(null);
    setUsageLoading(true);
    try {
      const { data } = await api.get(`/admin/coupons/${coupon.id}/usage`);
      setUsageData(data);
    } finally {
      setUsageLoading(false);
    }
  };

  const startEdit = (c) => {
    setEditing(c.id);
    setForm({
      code: c.code, discount_type: c.discount_type, discount_value: c.discount_value,
      valid_until: c.valid_until ? c.valid_until.slice(0, 10) : "",
      max_uses: c.max_uses, is_active: c.is_active,
    });
    setError("");
  };
  const startNew = () => { setEditing("new"); setForm(EMPTY_COUPON); setError(""); };
  const cancel = () => { setEditing(null); setForm(EMPTY_COUPON); setError(""); };

  const save = async () => {
    setError("");
    try {
      const payload = {
        code: form.code.toUpperCase().trim(),
        discount_type: form.discount_type,
        discount_value: parseFloat(form.discount_value) || 0,
        valid_until: form.valid_until ? new Date(form.valid_until).toISOString() : null,
        max_uses: parseInt(form.max_uses) || 0,
        is_active: !!form.is_active,
      };
      if (editing === "new") await api.post("/admin/coupons", payload);
      else await api.put(`/admin/coupons/${editing}`, payload);
      cancel();
      load();
    } catch (e) {
      setError(formatApiError(e.response?.data?.detail) || e.message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir este cupom?")) return;
    await api.delete(`/admin/coupons/${id}`);
    load();
  };

  return (
    <div data-testid="coupons-tab">
      <div className="flex justify-between items-center mb-6">
        <p className="text-sm text-slate-600">{list.length} cupom(ns) cadastrado(s)</p>
        <button onClick={startNew} className="bg-slate-900 hover:bg-black text-white font-bold px-4 py-2 text-sm inline-flex items-center gap-2 transition-colors" data-testid="new-coupon-button">
          <Plus className="h-4 w-4" /> Novo cupom
        </button>
      </div>

      {/* Resumo geral */}
      {summary.length > 0 && (
        <div className="bg-white border border-slate-200 p-5 mb-6" data-testid="coupons-summary">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-amber-500" />
            <h3 className="font-display font-bold text-sm tracking-tight text-slate-900 uppercase">Uso histórico</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <SummaryStat label="Cupons usados" value={summary.length} />
            <SummaryStat label="Pedidos com cupom" value={summary.reduce((a, s) => a + (s.total_orders || 0), 0)} />
            <SummaryStat label="Aprovados" value={summary.reduce((a, s) => a + (s.approved_orders || 0), 0)} />
            <SummaryStat label="Desconto concedido" value={brl(summary.reduce((a, s) => a + (s.total_discount || 0), 0))} />
          </div>
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-y border-slate-200">
                <tr>
                  <th className="text-left px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Código</th>
                  <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Pedidos</th>
                  <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Aprovados</th>
                  <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Desconto</th>
                  <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Receita</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={s.code} className="border-b border-slate-100" data-testid={`summary-row-${s.code}`}>
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">{s.code}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{s.total_orders}</td>
                    <td className="px-3 py-2 text-right text-emerald-700 font-semibold">{s.approved_orders}</td>
                    <td className="px-3 py-2 text-right text-amber-700">{brl(s.total_discount)}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{brl(s.total_revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && (
        <div className="bg-white border border-slate-200 p-6 mb-6" data-testid="coupon-form">
          <h3 className="font-display font-bold text-lg text-slate-900 mb-4">{editing === "new" ? "Novo cupom" : "Editar cupom"}</h3>
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mb-4" data-testid="coupon-form-error">{error}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">Código</label>
              <input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="EX: PRIMEIRO10" className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm font-mono uppercase" data-testid="coupon-code" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">Tipo de desconto</label>
              <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="coupon-type">
                <option value="percent">Percentual (%)</option>
                <option value="fixed">Valor fixo (R$)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">Valor do desconto {form.discount_type === "percent" ? "(%)" : "(R$)"}</label>
              <input type="number" step="0.01" min="0" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="coupon-value" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">Válido até (opcional)</label>
              <input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="coupon-valid-until" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-1.5">Limite de usos (0 = ilimitado)</label>
              <input type="number" min="0" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="coupon-max-uses" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} data-testid="coupon-active" />
                Cupom ativo
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button onClick={cancel} className="px-4 py-2 text-sm font-bold text-slate-700 hover:text-slate-900" data-testid="cancel-coupon">Cancelar</button>
            <button onClick={save} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-6 py-2 text-sm inline-flex items-center gap-2 transition-colors" data-testid="save-coupon">
              <Save className="h-4 w-4" /> Salvar
            </button>
          </div>
        </div>
      )}

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Código</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Desconto</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Validade</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Usos</th>
                <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Status</th>
                <th className="text-right px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <React.Fragment key={c.id}>
                <tr className="border-b border-slate-100" data-testid={`coupon-row-${c.id}`}>
                  <td className="px-4 py-3 font-bold text-slate-900 font-mono">{c.code}</td>
                  <td className="px-4 py-3 text-slate-700">{c.discount_type === "percent" ? `${c.discount_value}%` : brl(c.discount_value)}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{c.valid_until ? new Date(c.valid_until).toLocaleDateString("pt-BR") : "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{c.used_count}{c.max_uses > 0 ? ` / ${c.max_uses}` : ""}</td>
                  <td className="px-4 py-3">{c.is_active ? <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-1">Ativo</span> : <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1">Inativo</span>}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openUsage(c)} className="text-slate-700 hover:text-amber-600 h-10 w-10 inline-grid place-items-center" title="Ver histórico de uso" data-testid={`usage-coupon-${c.id}`}><BarChart3 className="h-4 w-4 inline" /></button>
                    <button onClick={() => startEdit(c)} className="text-slate-700 hover:text-amber-600 h-10 w-10 inline-grid place-items-center" data-testid={`edit-coupon-${c.id}`}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(c.id)} className="text-slate-700 hover:text-red-600 h-10 w-10 inline-grid place-items-center" data-testid={`delete-coupon-${c.id}`}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
                {usageOpen === c.id && (
                  <tr className="bg-slate-50/60" data-testid={`usage-panel-${c.id}`}>
                    <td colSpan="6" className="p-5 border-b border-slate-100">
                      {usageLoading || !usageData ? (
                        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                      ) : (
                        <div className="sticky left-4 max-w-[calc(100vw-4rem)]"><CouponUsagePanel data={usageData} onClose={() => { setUsageOpen(null); setUsageData(null); }} /></div>
                      )}
                    </td>
                  </tr>
                )}
                </React.Fragment>
              ))}
              {list.length === 0 && <tr><td colSpan="6" className="text-center py-12 text-slate-500">Nenhum cupom cadastrado.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── REVIEWS ───────────────────────────────────────────────────────────────
function ReviewsTab() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apostilas, setApostilas] = useState({});

  const load = async () => {
    setLoading(true);
    const [r1, r2] = await Promise.all([api.get("/admin/reviews"), api.get("/admin/apostilas")]);
    setReviews(r1.data);
    const map = {};
    r2.data.forEach(a => { map[a.id] = a.title; });
    setApostilas(map);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!window.confirm("Excluir esta avaliação?")) return;
    await api.delete(`/admin/reviews/${id}`);
    load();
  };

  return (
    <div data-testid="reviews-tab">
      <p className="text-sm text-slate-600 mb-4">{reviews.length} avaliação(ões)</p>
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" /> : (
        <ul className="space-y-3">
          {reviews.length === 0 && <li className="text-slate-500 bg-white border border-slate-200 p-8 text-center">Nenhuma avaliação ainda.</li>}
          {reviews.map((r) => (
            <li key={r.id} className="bg-white border border-slate-200 p-5" data-testid={`admin-review-${r.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-display font-bold text-slate-900">{r.user_name}</span>
                    <span className="text-amber-400">{"★".repeat(r.rating)}<span className="text-slate-300">{"★".repeat(5 - r.rating)}</span></span>
                    <span className="text-xs font-mono text-slate-500">{new Date(r.created_at).toLocaleDateString("pt-BR")}</span>
                  </div>
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">{apostilas[r.apostila_id] || r.apostila_id}</div>
                  <p className="text-sm text-slate-700">"{r.comment}"</p>
                </div>
                <button onClick={() => remove(r.id)} className="text-slate-500 hover:text-red-600 shrink-0 h-10 w-10 grid place-items-center" data-testid={`delete-review-${r.id}`} aria-label="Excluir avaliação">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── USERS ─────────────────────────────────────────────────────────────────
function UsersTab() {
  const [users, setUsers] = useState([]);
  useEffect(() => { api.get("/admin/users").then(r => setUsers(r.data)).catch(() => {}); }, []);
  return (
    <div data-testid="users-tab">
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Nome</th>
              <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">E-mail</th>
              <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Tipo</th>
              <th className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">Cadastro</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-100">
                <td className="px-4 py-3 font-bold text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-700">{u.email}</td>
                <td className="px-4 py-3"><span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 ${u.role === "admin" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-700"}`}>{u.role}</span></td>
                <td className="px-4 py-3 text-slate-500 text-xs">{new Date(u.created_at).toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── CONFIG ────────────────────────────────────────────────────────────────
function ConfigTab() {
  const [cfg, setCfg] = useState({ access_token: "", public_key: "", account_label: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.get("/admin/mp-config").then((r) => {
      setCfg({ access_token: r.data.access_token || "", public_key: r.data.public_key || "", account_label: r.data.account_label || "" });
      setLoading(false);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      await api.put("/admin/mp-config", cfg);
      setMsg("✓ Credenciais salvas com sucesso!");
    } catch (e) {
      setMsg("Erro: " + formatApiError(e.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-slate-400" />;

  return (
    <div className="max-w-2xl" data-testid="config-tab">
      <div className="bg-white border border-slate-200 p-6">
        <h3 className="font-display font-bold text-xl text-slate-900">Credenciais Mercado Pago</h3>
        <p className="text-sm text-slate-600 mt-2">Configure suas credenciais para receber pagamentos. Você pode atualizar a qualquer momento para trocar de conta de recebimento.</p>
        <p className="text-xs text-slate-500 mt-3">Obtenha em: <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noreferrer" className="font-bold underline">Mercado Pago Developers</a></p>

        <div className="space-y-4 mt-6">
          <Field label="Apelido da conta (opcional)">
            <input type="text" value={cfg.account_label} onChange={(e) => setCfg({ ...cfg, account_label: e.target.value })} placeholder="Ex: Conta principal" className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="config-label" />
          </Field>
          <Field label="Access Token (PROD ou TEST)">
            <input type="password" value={cfg.access_token} onChange={(e) => setCfg({ ...cfg, access_token: e.target.value })} placeholder="APP_USR-... ou TEST-..." className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm font-mono" data-testid="config-token" />
          </Field>
          <Field label="Public Key">
            <input type="text" value={cfg.public_key} onChange={(e) => setCfg({ ...cfg, public_key: e.target.value })} placeholder="APP_USR-... ou TEST-..." className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm font-mono" data-testid="config-public-key" />
          </Field>
        </div>

        {msg && <div className="mt-4 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-3" data-testid="config-msg">{msg}</div>}

        <button onClick={save} disabled={saving} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-6 py-3 mt-6 inline-flex items-center gap-2 transition-colors" data-testid="save-config">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar credenciais
        </button>
      </div>

      <div className="bg-amber-50 border border-amber-200 p-5 mt-6 text-sm text-amber-900">
        <strong>💡 Dica:</strong> Para configurar webhooks no Mercado Pago, use a URL <code className="bg-white px-2 py-0.5 font-mono text-xs break-all">{process.env.REACT_APP_BACKEND_URL}/api/webhooks/mercadopago</code> no painel de notificações da sua aplicação MP.
      </div>
    </div>
  );
}

// ── EMAIL (Resend) ────────────────────────────────────────────────────────
function EmailTab() {
  const [cfg, setCfg] = useState({ api_key: "", sender_email: "", sender_name: "" });
  const [meta, setMeta] = useState({ configured: false, source: "none", api_key_masked: "", has_api_key: false, sender_email: "", sender_name: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/admin/email-config");
    setMeta(data);
    setCfg({ api_key: "", sender_email: data.sender_email || "", sender_name: data.sender_name || "" });
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      const payload = {
        sender_email: cfg.sender_email.trim(),
        sender_name: cfg.sender_name.trim(),
      };
      if (cfg.api_key && cfg.api_key.trim()) {
        payload.api_key = cfg.api_key.trim();
      }
      await api.put("/admin/email-config", payload);
      setMsg("✓ Configurações salvas com sucesso!");
      setCfg({ ...cfg, api_key: "" });
      await load();
    } catch (e) {
      setMsg("Erro: " + formatApiError(e.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const clearKey = async () => {
    if (!window.confirm("Remover a API key configurada? O sistema voltará a usar a chave de .env (se houver) ou modo mock.")) return;
    setSaving(true);
    try {
      await api.put("/admin/email-config", { api_key: "" });
      setMsg("✓ API key removida.");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    setTestMsg(null);
    try {
      const { data } = await api.post("/admin/email-config/test", { to: testTo.trim() });
      setTestMsg({ ok: data.ok, mock: data.mock, message: data.message });
    } catch (e) {
      setTestMsg({ ok: false, mock: false, message: formatApiError(e.response?.data?.detail) || e.message });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-slate-400" />;

  const sourceBadge = meta.source === "db"
    ? <span className="text-[10px] font-mono uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-1">Painel admin</span>
    : meta.source === "env"
      ? <span className="text-[10px] font-mono uppercase tracking-wider bg-blue-100 text-blue-700 px-2 py-1">.env</span>
      : <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1">Não configurado</span>;

  return (
    <div className="max-w-2xl" data-testid="email-tab">
      <div className="bg-white border border-slate-200 p-6">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-display font-bold text-xl text-slate-900">Email transacional (Resend)</h3>
            <p className="text-sm text-slate-600 mt-2">Configure o envio automático de e-mails de confirmação de pedido, recuperação de senha e notificações.</p>
            <p className="text-xs text-slate-500 mt-3">Crie sua conta gratuita em: <a href="https://resend.com/api-keys" target="_blank" rel="noreferrer" className="font-bold underline">resend.com/api-keys</a></p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {sourceBadge}
            {meta.configured && <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Ativo</span>}
          </div>
        </div>

        <div className="mt-5 bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700" data-testid="email-current-status">
          <div><strong>Status atual:</strong> {meta.configured ? "Emails reais via Resend" : "Modo mock (apenas log no console)"}</div>
          {meta.api_key_masked && <div className="mt-1"><strong>API Key:</strong> <code className="font-mono">{meta.api_key_masked}</code></div>}
          <div className="mt-1"><strong>Remetente:</strong> {meta.sender_name} &lt;{meta.sender_email}&gt;</div>
        </div>

        <div className="space-y-4 mt-6">
          <Field label="API Key Resend (deixe em branco para manter atual)">
            <input type="password" value={cfg.api_key} onChange={(e) => setCfg({ ...cfg, api_key: e.target.value })} placeholder="re_..." className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm font-mono" data-testid="email-api-key" />
          </Field>
          <Field label="E-mail do remetente">
            <input type="email" value={cfg.sender_email} onChange={(e) => setCfg({ ...cfg, sender_email: e.target.value })} placeholder="contato@seudominio.com.br" className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="email-sender" />
          </Field>
          <Field label="Nome do remetente">
            <input type="text" value={cfg.sender_name} onChange={(e) => setCfg({ ...cfg, sender_name: e.target.value })} placeholder="ConcursoAprova" className="w-full px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="email-sender-name" />
          </Field>
        </div>

        {msg && <div className="mt-4 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-3" data-testid="email-msg">{msg}</div>}

        <div className="flex gap-3 mt-6">
          <button onClick={save} disabled={saving} className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-6 py-3 inline-flex items-center gap-2 transition-colors disabled:opacity-50" data-testid="save-email-config">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
          </button>
          {meta.source === "db" && meta.has_api_key && (
            <button onClick={clearKey} disabled={saving} className="text-sm text-slate-600 hover:text-red-600 font-bold px-4 py-3 inline-flex items-center gap-2" data-testid="clear-email-key">
              Remover API key
            </button>
          )}
        </div>
      </div>

      {/* Bloco de teste */}
      <div className="bg-white border border-slate-200 p-6 mt-6">
        <h3 className="font-display font-bold text-lg text-slate-900">Enviar e-mail de teste</h3>
        <p className="text-sm text-slate-600 mt-2">Confira se as credenciais estão funcionando antes de ir para produção.</p>
        <div className="flex gap-3 mt-4">
          <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="seuemail@exemplo.com" className="flex-1 px-3 py-2 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="email-test-to" />
          <button onClick={sendTest} disabled={testing || !testTo.includes("@")} className="bg-slate-900 hover:bg-black text-white font-bold px-5 py-2 inline-flex items-center gap-2 transition-colors disabled:opacity-50" data-testid="send-test-email">
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Enviar teste
          </button>
        </div>
        {testMsg && (
          <div className={`mt-4 text-sm px-4 py-3 border ${testMsg.ok ? "bg-emerald-50 border-emerald-200 text-emerald-800" : testMsg.mock ? "bg-blue-50 border-blue-200 text-blue-800" : "bg-red-50 border-red-200 text-red-800"}`} data-testid="email-test-result">
            {testMsg.message}
          </div>
        )}
      </div>

      <div className="bg-amber-50 border border-amber-200 p-5 mt-6 text-sm text-amber-900">
        <strong>💡 Dica:</strong> Para enviar de seu próprio domínio (ex: contato@seusite.com.br), verifique o domínio em <a className="underline font-bold" href="https://resend.com/domains" target="_blank" rel="noreferrer">resend.com/domains</a>. Sem domínio verificado, use <code className="bg-white px-2 py-0.5 font-mono text-xs">onboarding@resend.dev</code>.
      </div>
    </div>
  );
}

// ── HELPERS de Cupons ─────────────────────────────────────────────────────
function SummaryStat({ label, value }) {
  return (
    <div className="bg-slate-50 border border-slate-200 p-3" data-testid={`summary-stat-${label}`}>
      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{label}</div>
      <div className="font-display font-bold text-xl text-slate-900 mt-1">{value}</div>
    </div>
  );
}

function CouponUsagePanel({ data, onClose }) {
  const { coupon, orders, stats } = data;
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="font-mono text-xs uppercase tracking-wider text-slate-500">Histórico de uso</div>
          <div className="font-display font-black text-lg text-slate-900">{coupon.code}</div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-700 h-10 w-10 grid place-items-center" data-testid="close-usage-panel"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <SummaryStat label="Total" value={stats.total_orders} />
        <SummaryStat label="Aprovados" value={stats.approved_orders} />
        <SummaryStat label="Pendentes" value={stats.pending_orders} />
        <SummaryStat label="Desconto" value={brl(stats.total_discount)} />
        <SummaryStat label="Receita" value={brl(stats.total_revenue)} />
      </div>
      {orders.length === 0 ? (
        <div className="text-center text-sm text-slate-500 py-6">Nenhum pedido usou este cupom ainda.</div>
      ) : (
        <div className="overflow-x-auto bg-white border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Data</th>
                <th className="text-left px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Cliente</th>
                <th className="text-left px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Apostila</th>
                <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Valor</th>
                <th className="text-right px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Desconto</th>
                <th className="text-left px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-slate-100" data-testid={`usage-order-${o.id}`}>
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(o.created_at).toLocaleString("pt-BR")}</td>
                  <td className="px-3 py-2 text-slate-700">{o.user_name || o.user_email}<div className="text-[10px] text-slate-500">{o.user_email}</div></td>
                  <td className="px-3 py-2 text-slate-700 max-w-xs truncate" title={o.apostila_title}>{o.apostila_title}</td>
                  <td className="px-3 py-2 text-right text-slate-900 font-bold">{brl(o.amount)}</td>
                  <td className="px-3 py-2 text-right text-amber-700">{brl(o.discount_amount)}</td>
                  <td className="px-3 py-2"><OrderStatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function OrderStatusBadge({ status }) {
  const map = {
    approved: { cls: "bg-emerald-100 text-emerald-700", label: "Aprovado" },
    pending: { cls: "bg-amber-100 text-amber-700", label: "Pendente" },
    rejected: { cls: "bg-red-100 text-red-700", label: "Recusado" },
    cancelled: { cls: "bg-slate-100 text-slate-600", label: "Cancelado" },
  };
  const m = map[status] || { cls: "bg-slate-100 text-slate-600", label: status };
  return <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 ${m.cls}`}>{m.label}</span>;
}
