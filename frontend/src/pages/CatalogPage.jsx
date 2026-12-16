import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { Filter, Search, BookOpen } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";

export default function CatalogPage() {
  const [apostilas, setApostilas] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [orgFilter, setOrgFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/organizations").then((r) => setOrgs(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = orgFilter ? { organization: orgFilter } : {};
    api.get("/apostilas", { params })
      .then((r) => setApostilas(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orgFilter]);

  const filtered = apostilas.filter((a) =>
    !search ||
    a.title.toLowerCase().includes(search.toLowerCase()) ||
    a.organization.toLowerCase().includes(search.toLowerCase()) ||
    a.role_target.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-white min-h-screen" data-testid="catalog-page">
      {/* HEADER */}
      <section className="bg-slate-950 text-white py-16 border-b-4 border-amber-400 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 mb-3">Catálogo completo</div>
          <h1 className="font-display text-4xl lg:text-5xl font-black tracking-tight">Encontre a apostila ideal.</h1>
          <p className="text-slate-300 mt-4 max-w-2xl">Filtre por concurso e descubra o material que vai te levar à aprovação.</p>
        </div>
      </section>

      {/* FILTERS */}
      <section className="border-b border-slate-200 sticky top-20 bg-white/95 backdrop-blur z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center">
          <div className="relative w-full md:w-80 md:shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por concurso, cargo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 text-sm"
              data-testid="catalog-search"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap min-w-0 flex-1 pb-1">
            <Filter className="h-4 w-4 text-slate-500 shrink-0" />
            <button
              onClick={() => setOrgFilter("")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${!orgFilter ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              data-testid="filter-all"
            >
              Todos
            </button>
            {orgs.map((o) => (
              <button
                key={o.organization}
                onClick={() => setOrgFilter(o.organization)}
                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${orgFilter === o.organization ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
                data-testid={`filter-${o.organization}`}
              >
                {o.organization}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* GRID */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-slate-100 aspect-[3/4] shimmer"></div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-24" data-testid="empty-catalog">
              <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">Nenhuma apostila encontrada.</p>
            </div>
          ) : (
            <>
              <div className="text-sm text-slate-500 mb-6 font-mono uppercase tracking-wider" data-testid="results-count">{filtered.length} apostila(s) encontrada(s)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((a) => (
                  <Link to={`/apostilas/${a.id}`} key={a.id} className="group bg-white border border-slate-200 hover:border-slate-900 lift" data-testid={`catalog-card-${a.id}`}>
                    <div className="aspect-[3/2] bg-slate-900 relative overflow-hidden">
                      {a.cover_url ? (
                        <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
                      ) : (
                        <CoverArt apostila={a} />
                      )}
                      {a.is_featured && (
                        <div className="absolute top-10 right-3 bg-amber-400 text-slate-900 text-[10px] font-mono uppercase tracking-[0.15em] font-bold px-2 py-1 inline-flex items-center gap-1">
                          <span>★</span> Destaque
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">{a.role_target} · {a.pages} páginas</div>
                      <h3 className="font-display font-bold text-slate-900 leading-tight group-hover:text-amber-600 transition-colors line-clamp-2 min-h-[3rem]">{a.title}</h3>
                      <div className="mt-4 flex items-end justify-between">
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">À vista</div>
                          <div className="font-display font-black text-2xl text-slate-900">{brl(a.price)}</div>
                        </div>
                        <div className="bg-slate-900 group-hover:bg-amber-400 group-hover:text-slate-900 text-white px-4 py-2 text-sm font-bold transition-colors">
                          Ver
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
