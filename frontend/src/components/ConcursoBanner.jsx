import { Link } from "react-router-dom";
import { ArrowRight, Layers } from "lucide-react";
import { paletteFor } from "@/components/CoverArt";
import { brl } from "@/lib/api";

export function BannerBackdrop({ concurso, className = "" }) {
  const p = paletteFor(concurso.name);
  if (concurso.banner_url) {
    return <img src={`${process.env.REACT_APP_BACKEND_URL}${concurso.banner_url}`} alt="" className={`absolute inset-0 w-full h-full object-cover ${className}`} />;
  }
  return (
    <div className={`absolute inset-0 ${className}`} style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}>
      <div className="absolute inset-0 bg-grid-dark opacity-40" />
      <div className="absolute -right-6 -bottom-8 font-display font-black text-white/5 text-[8rem] leading-none select-none" aria-hidden="true">{concurso.name.slice(0, 3).toUpperCase()}</div>
    </div>
  );
}

export function ConcursoBanner({ c }) {
  const n = c.apostila_count;
  return (
    <Link to={`/concurso/${c.slug}`} className="group relative block aspect-[16/10] overflow-hidden bg-slate-900 border-b-4 border-amber-400 focus:outline-none focus:ring-4 focus:ring-amber-300" data-testid={`concurso-banner-${c.slug}`}>
      <BannerBackdrop concurso={c} className="transition-transform duration-500 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <div className="font-display font-black text-white text-xl sm:text-2xl leading-tight tracking-tight">{c.name}</div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[11px] font-mono uppercase tracking-wider text-slate-200">
          <span className="inline-flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> {n} {n === 1 ? "apostila" : "apostilas"}{c.min_price != null && <> · a partir de {brl(c.min_price)}</>}</span>
          <span className="inline-flex items-center gap-1 text-amber-400 font-bold">Ver <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
        </div>
      </div>
    </Link>
  );
}
