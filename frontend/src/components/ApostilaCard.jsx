import { Link } from "react-router-dom";
import { ArrowRight, Star, Pin } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { ProductBadge } from "@/components/ProductBadge";
import { PriceTag } from "@/components/PriceTag";
import { apostilaPath } from "@/lib/catalog";

function Cover({ a }) {
  return a.cover_url ? (
    <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
  ) : (
    <CoverArt apostila={a} />
  );
}

function CornerTags({ a, showFeaturedTag }) {
  return (
    <div className="absolute top-0 left-0 z-10 flex flex-col items-start gap-1">
      {a.badge ? (
        <ProductBadge badge={a.badge} testid={`badge-${a.id}`} />
      ) : showFeaturedTag ? (
        <div className="bg-blue-700 text-white text-[10px] font-mono uppercase tracking-[0.15em] font-bold px-2.5 py-1.5 inline-flex items-center gap-1 rounded-md" data-testid={`featured-badge-${a.id}`}>
          <Star className="h-3 w-3 fill-current" aria-hidden="true" /> Destaque
        </div>
      ) : null}
    </div>
  );
}

function Rating({ a }) {
  if (!a.rating_count) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
      <Star className="h-3 w-3 fill-blue-700 text-blue-700" aria-hidden="true" />
      <b className="text-slate-900">{a.rating_avg}</b> ({a.rating_count})
    </span>
  );
}

export function ApostilaCard({ a, variant = "vertical", testid, showFeaturedTag = false }) {
  const org = (a.org_short_name || "").trim() || a.organization;
  const meta2 = [a.banca, a.pages ? `${a.pages} págs` : null].filter(Boolean).join(" · ");
  const metaBlock = (cls) => (
    <div className={`font-mono uppercase tracking-wider text-slate-500 break-words ${cls}`} title={[a.organization, a.banca].filter(Boolean).join(" · ")} data-testid="card-meta">
      <div>{org}</div>
      {meta2 && <div className="mt-0.5">{meta2}</div>}
    </div>
  );
  const to = apostilaPath(a);
  if (variant === "horizontal") {
    return (
      <Link to={to} className="group relative flex gap-5 bg-white border border-slate-200 hover:border-blue-700 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.45)] p-4 transition-all rounded-md" data-testid={testid}>
        {a.is_pinned && (
          <span className="absolute top-3 right-3 text-blue-700" title="Fixada no topo" data-testid={`pinned-icon-${a.id}`}><Pin className="h-4 w-4 fill-current" aria-hidden="true" /></span>
        )}
        <div className="relative w-[38%] max-w-[180px] shrink-0 aspect-[3/4] shadow-[0_18px_28px_-14px_rgba(15,23,42,0.55)] overflow-hidden">
          <Cover a={a} />
          <CornerTags a={a} showFeaturedTag={showFeaturedTag} />
        </div>
        <div className="flex flex-col min-w-0 flex-1 py-1">
          {metaBlock("text-[11px] pr-6")}
          <h3 className="font-display font-bold text-slate-900 text-lg leading-snug mt-2 break-words group-hover:text-blue-800 transition-colors" title={a.title}>{a.title}</h3>
          <div className="mt-2 min-h-[1.25rem]"><Rating a={a} /></div>
          <div className="mt-auto pt-4 flex items-end justify-between gap-2">
            <PriceTag a={a} size="md" testid={`price-${a.id}`} />
            <span className="text-sm font-bold text-slate-900 inline-flex items-center gap-1 border-b-2 border-blue-600 pb-0.5 group-hover:gap-2 transition-all">Ver <ArrowRight className="h-3.5 w-3.5" /></span>
          </div>
        </div>
      </Link>
    );
  }
  return (
    <Link to={to} className="group flex flex-col overflow-hidden bg-white border border-slate-200 hover:border-blue-700 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.45)] transition-all rounded-md" data-testid={testid}>
      <div className="bg-slate-100 p-5 pb-4">
        <div className="relative aspect-[3/4] shadow-[0_20px_30px_-14px_rgba(15,23,42,0.55)] overflow-hidden group-hover:-translate-y-1 transition-transform duration-300">
          <Cover a={a} />
          <CornerTags a={a} showFeaturedTag={showFeaturedTag} />
        </div>
      </div>
      <div className="p-4 flex flex-col flex-1">
        {metaBlock("text-[10px]")}
        <h3 className="font-display font-bold text-slate-900 text-[15px] leading-snug mt-1.5 min-h-[2.6rem] break-words group-hover:text-blue-800 transition-colors" title={a.title}>{a.title}</h3>
        <div className="mt-1 mb-3 min-h-[1.25rem]"><Rating a={a} /></div>
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
          <PriceTag a={a} size="sm" testid={`price-${a.id}`} />
          <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1 whitespace-nowrap group-hover:gap-2 transition-all pb-1">Ver<span className="hidden sm:inline"> detalhes</span> <ArrowRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
