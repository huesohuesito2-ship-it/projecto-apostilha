import { Link } from "react-router-dom";
import { ArrowRight, Layers } from "lucide-react";
import { paletteFor, CoverArt } from "@/components/CoverArt";
import { brl } from "@/lib/api";

const TILT = [-7, 0, 7];

function CoverFan({ samples, name }) {
  const list = (samples && samples.length ? samples : [{ organization: name, role_target: "" }]).slice(0, 3);
  const tilts = list.length === 1 ? [0] : list.length === 2 ? [-5, 5] : TILT;
  return (
    <div className="absolute right-4 sm:right-6 top-4 bottom-[4.5rem] flex items-center justify-end pointer-events-none" data-testid="concurso-cover-fan" aria-hidden="true">
      {list.map((a, i) => (
        <div key={i} className={`h-full aspect-[3/4] shrink-0 overflow-hidden shadow-[0_18px_40px_-10px_rgba(0,0,0,0.7)] border border-white/10 ${i > 0 ? "-ml-[22%]" : ""}`} style={{ transform: `rotate(${tilts[i]}deg)`, zIndex: i === 1 ? 2 : 1 }}>
          {a.cover_url
            ? <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt="" className="w-full h-full object-cover" />
            : <CoverArt apostila={a} />}
        </div>
      ))}
    </div>
  );
}

export function BannerBackdrop({ concurso, className = "", fanClassName = "" }) {
  const p = paletteFor(concurso.name);
  if (concurso.banner_url) {
    return <img src={`${process.env.REACT_APP_BACKEND_URL}${concurso.banner_url}`} alt="" className={`absolute inset-0 w-full h-full object-cover ${className}`} />;
  }
  return (
    <>
      <div className={`absolute inset-0 ${className}`} style={{ background: `radial-gradient(110% 90% at 25% 15%, ${p.to} 0%, ${p.from} 72%)` }}>
        <div className="absolute inset-0 opacity-60" style={{ backgroundImage: `repeating-linear-gradient(135deg, ${p.accent}1f 0, ${p.accent}1f 1px, transparent 1px, transparent 14px)` }} />
      </div>
      <div className={fanClassName}><CoverFan samples={concurso.samples} name={concurso.name} /></div>
    </>
  );
}

export function ConcursoBanner({ c }) {
  const n = c.apostila_count;
  return (
    <Link to={`/concurso/${c.slug}`} className="group relative block aspect-[16/10] overflow-hidden bg-slate-900 border-b-4 border-amber-400 focus:outline-none focus:ring-4 focus:ring-amber-300" data-testid={`concurso-banner-${c.slug}`}>
      <BannerBackdrop concurso={c} />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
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
