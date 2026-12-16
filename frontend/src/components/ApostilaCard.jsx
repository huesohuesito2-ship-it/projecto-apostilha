import { Link } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import { brl } from "@/lib/api";
import { CoverArt } from "@/components/CoverArt";

function Cover({ a }) {
  return a.cover_url ? (
    <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
  ) : (
    <CoverArt apostila={a} />
  );
}

function FeaturedTag({ id }) {
  return (
    <div className="absolute top-0 left-0 z-10 bg-amber-400 text-slate-950 text-[10px] font-mono uppercase tracking-[0.15em] font-bold px-2.5 py-1.5 inline-flex items-center gap-1" data-testid={`featured-badge-${id}`}>
      <Star className="h-3 w-3 fill-current" aria-hidden="true" /> Destaque
    </div>
  );
}

export function ApostilaCard({ a, variant = "vertical", testid, showFeaturedTag = false }) {
  const meta = [a.role_target, a.pages ? `${a.pages} páginas` : null].filter(Boolean).join(" · ");
  if (variant === "horizontal") {
    return (
      <Link to={`/apostilas/${a.id}`} className="group flex gap-5 bg-white border border-slate-200 hover:border-slate-900 p-4 transition-colors" data-testid={testid}>
        <div className="relative w-[38%] max-w-[180px] shrink-0 aspect-[3/4] shadow-[0_18px_28px_-14px_rgba(15,23,42,0.55)] overflow-hidden">
          <Cover a={a} />
          {showFeaturedTag && <FeaturedTag id={a.id} />}
        </div>
        <div className="flex flex-col min-w-0 flex-1 py-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 line-clamp-2">{meta}</div>
          <h3 className="font-display font-bold text-slate-900 text-lg leading-snug mt-2 line-clamp-3 group-hover:text-amber-700 transition-colors">{a.title}</h3>
          <div className="mt-auto pt-4">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">À vista</div>
            <div className="flex items-end justify-between gap-2">
              <div className="font-display font-black text-2xl text-slate-900">{brl(a.price)}</div>
              <span className="text-sm font-bold text-slate-900 inline-flex items-center gap-1 border-b-2 border-amber-400 pb-0.5 group-hover:gap-2 transition-all">Ver <ArrowRight className="h-3.5 w-3.5" /></span>
            </div>
          </div>
        </div>
      </Link>
    );
  }
  return (
    <Link to={`/apostilas/${a.id}`} className="group flex flex-col bg-white border border-slate-200 hover:border-slate-900 transition-colors" data-testid={testid}>
      <div className="bg-slate-100 p-5 pb-4">
        <div className="relative aspect-[3/4] shadow-[0_20px_30px_-14px_rgba(15,23,42,0.55)] overflow-hidden group-hover:-translate-y-1 transition-transform duration-300">
          <Cover a={a} />
          {showFeaturedTag && <FeaturedTag id={a.id} />}
        </div>
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 line-clamp-1">{meta}</div>
        <h3 className="font-display font-bold text-slate-900 text-[15px] leading-snug mt-1.5 line-clamp-2 min-h-[2.6rem] group-hover:text-amber-700 transition-colors">{a.title}</h3>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div className="font-display font-black text-lg text-slate-900">{brl(a.price)}</div>
          <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1 whitespace-nowrap group-hover:gap-2 transition-all">Ver<span className="hidden sm:inline"> detalhes</span> <ArrowRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
