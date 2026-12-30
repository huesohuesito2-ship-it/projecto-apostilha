import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { ApostilaCard } from "@/components/ApostilaCard";
import { BannerBackdrop } from "@/components/ConcursoBanner";
import { ArrowLeft, Loader2, Layers, ShieldCheck } from "lucide-react";

const heroSize = (n) => (n.length <= 14 ? "text-4xl sm:text-6xl" : n.length <= 34 ? "text-3xl sm:text-5xl" : n.length <= 60 ? "text-2xl sm:text-4xl" : "text-xl sm:text-3xl");

export default function ConcursoPage() {
  const { slug } = useParams();
  const [concurso, setConcurso] = useState(null);
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    setState("loading");
    api.get(`/concursos/${slug}`).then(async (r) => {
      setConcurso(r.data);
      const a = await api.get("/apostilas", { params: { organization: r.data.name } });
      setItems(a.data);
      setState("ok");
    }).catch(() => setState("missing"));
  }, [slug]);

  if (state === "loading") return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (state === "missing") {
    return (
      <div className="min-h-[60vh] grid place-items-center text-center px-4" data-testid="concurso-not-found">
        <div>
          <p className="text-slate-600">Concurso não encontrado.</p>
          <Link to="/apostilas" className="inline-block mt-4 bg-slate-900 text-white font-bold px-6 py-3 rounded-md">Ver todas as apostilas</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen" data-testid="concurso-page">
      <section className="relative overflow-hidden bg-slate-950 text-white border-b-4 border-blue-600">
        <BannerBackdrop concurso={concurso} fanClassName="hidden lg:block" wide />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/30" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-16 sm:pb-16">
          <Link to="/apostilas" className="text-sm text-slate-300 hover:text-white inline-flex items-center gap-1 mb-8" data-testid="concurso-back"><ArrowLeft className="h-4 w-4" /> Todas as apostilas</Link>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Concurso{concurso.banca ? ` · Banca ${concurso.banca}` : ""}</div>
          <h1 className={`font-display font-black tracking-tighter leading-[1.05] max-w-3xl lg:max-w-[52%] ${heroSize(concurso.name)}`} data-testid="concurso-title">{concurso.name}</h1>
          {concurso.description && <p className="text-slate-300 mt-4 max-w-2xl leading-relaxed" data-testid="concurso-description">{concurso.description}</p>}
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs font-mono uppercase tracking-wider text-slate-300">
            <span className="inline-flex items-center gap-2"><Layers className="h-4 w-4 text-blue-400" aria-hidden="true" /> {items.length} {items.length === 1 ? "apostila" : "apostilas"} · vendidas individualmente</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" /> Garantia de 7 dias</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="font-display text-2xl font-black tracking-tight text-slate-900">Escolha o seu cargo</h2>
        <p className="text-slate-600 mt-1 mb-8 text-sm">Cada cargo tem a sua própria apostila. Compre só a que você precisa.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="concurso-apostilas">
          {items.map((a) => <ApostilaCard key={a.id} a={a} testid={`concurso-apostila-${a.id}`} />)}
        </div>
      </section>
    </div>
  );
}
