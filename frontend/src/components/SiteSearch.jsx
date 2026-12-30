import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, BookOpen, ListChecks, Loader2, X } from "lucide-react";
import { api, brl } from "@/lib/api";
import { apostilaPath } from "@/lib/catalog";

export function SiteSearch({ onNavigate, autoFocus = false, testid = "site-search" }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => { setQ(""); setRes(null); setOpen(false); }, [pathname]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setRes(null); return; }
    setLoading(true);
    const t = setTimeout(() => {
      api.get("/search", { params: { q: term } })
        .then((r) => setRes(r.data))
        .catch(() => setRes({ apostilas: [], simulados: [] }))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const done = () => { setOpen(false); setQ(""); onNavigate?.(); };
  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/apostilas?q=${encodeURIComponent(q.trim())}`);
    done();
  };

  const empty = res && !res.apostilas.length && !res.simulados.length;

  return (
    <div ref={boxRef} className="relative w-full" data-testid={testid}>
      <form onSubmit={submit} role="search">
        <label htmlFor={`${testid}-input`} className="sr-only">Buscar apostilas e simulados</label>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          id={`${testid}-input`}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          placeholder="Buscar concurso ou cargo…"
          className="w-full h-11 pl-9 pr-9 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 rounded-md text-sm outline-none transition-colors"
          data-testid={`${testid}-input`}
          autoComplete="off"
        />
        {loading ? (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 animate-spin" />
        ) : q ? (
          <button type="button" onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900" aria-label="Limpar busca">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </form>

      {open && res && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.35)] z-50 max-h-[70vh] overflow-y-auto rounded-md" data-testid={`${testid}-results`}>
          {empty && <div className="p-5 text-sm text-slate-600" data-testid={`${testid}-empty`}>Nada encontrado para “{q}”. Tente o nome do órgão (ex.: PM-GO) ou do cargo.</div>}
          {res.apostilas.length > 0 && (
            <div>
              <div className="px-4 pt-3 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-slate-500">Apostilas</div>
              {res.apostilas.map((a) => (
                <Link key={a.id} to={apostilaPath(a)} onClick={done} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50" data-testid={`search-result-apostila-${a.id}`}>
                  <BookOpen className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 break-words" title={a.title}>{a.title}</span>
                    <span className="block text-[11px] text-slate-500 break-words">{[a.organization, a.role_target, a.banca].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="text-sm font-bold text-slate-900 shrink-0">{brl(a.price)}</span>
                </Link>
              ))}
            </div>
          )}
          {res.simulados.length > 0 && (
            <div className="border-t border-slate-100">
              <div className="px-4 pt-3 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-slate-500">Simulados</div>
              {res.simulados.map((s) => (
                <Link key={s.id} to={`/simulados/${s.id}`} onClick={done} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50" data-testid={`search-result-simulado-${s.id}`}>
                  <ListChecks className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-sm font-semibold text-slate-900 break-words" title={s.title}>{s.title}</span>
                  <span className="text-xs font-bold text-slate-700 shrink-0">{s.price ? brl(s.price) : "Grátis"}</span>
                </Link>
              ))}
            </div>
          )}
          {!empty && (
            <button onClick={submit} className="w-full text-left px-4 py-3 border-t border-slate-100 text-sm font-bold text-slate-900 hover:bg-slate-50" data-testid={`${testid}-see-all`}>
              Ver todos os resultados para “{q}” →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
