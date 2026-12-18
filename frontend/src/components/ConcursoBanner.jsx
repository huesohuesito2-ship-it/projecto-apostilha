import { Link } from "react-router-dom";
import { ArrowRight, Layers } from "lucide-react";
import { paletteFor, CoverArt } from "@/components/CoverArt";
import { brl } from "@/lib/api";

import { fitText, displayName } from "@/lib/fitText";

const SHORT_LIMIT = 16;

export function bannerLayout(concurso) {
  const shown = displayName(concurso.name, concurso.short_name);
  const short = shown.length <= SHORT_LIMIT;
  const veryLong = shown.length > 40;
  const textW = short ? 38 : veryLong ? 56 : 48;
  const fit = fitText(shown, { width: textW, charEm: 0.62, lineHeight: 1.12, maxSize: 7.2, minSize: 3.6, maxHeight: 30, maxLines: 3 });
  return { shown, short, veryLong, textW, fanW: 100 - 5 - textW - 3 - 4, fit };
}

function CoverFan({ samples, name, count, fanW, wide }) {
  const list = (samples && samples.length ? samples : [{ organization: name, role_target: "" }]).slice(0, count);
  const tilts = list.length === 1 ? [0] : list.length === 2 ? [-5, 5] : [-7, 0, 7];
  const span = list.length === 1 ? 0.75 : 0.75 * (1 + (list.length - 1) * 0.6);
  const h = wide ? `min(72cqh, ${(fanW / span).toFixed(1)}cqw)` : `min(60cqh, ${(fanW / span).toFixed(1)}cqw)`;
  return (
    <div className="absolute flex items-center justify-end" style={{ right: "4cqw", top: wide ? "14cqh" : "5cqh", height: wide ? "72cqh" : "62cqh", width: `${fanW}cqw` }} data-testid="concurso-cover-fan" aria-hidden="true">
      {list.map((a, i) => (
        <div key={i} className="aspect-[3/4] shrink-0 overflow-hidden shadow-[0_18px_40px_-10px_rgba(0,0,0,0.7)] border border-white/10" style={{ height: h, marginLeft: i > 0 ? "-45%" : 0, transform: `rotate(${tilts[i]}deg)`, zIndex: i === 1 ? 2 : 1 }}>
          {a.cover_url
            ? <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt="" className="w-full h-full object-cover" />
            : <CoverArt apostila={{ ...a, organization: a.organization || name }} />}
        </div>
      ))}
    </div>
  );
}

export function BannerBackdrop({ concurso, className = "", fanClassName = "", wide = false }) {
  const p = paletteFor(concurso.name);
  if (concurso.banner_url) {
    return <img src={`${process.env.REACT_APP_BACKEND_URL}${concurso.banner_url}`} alt="" className={`absolute inset-0 w-full h-full object-cover ${className}`} />;
  }
  const lay = bannerLayout(concurso);
  const fanW = wide ? 40 : lay.fanW;
  const count = wide || lay.short ? 3 : lay.veryLong ? 1 : 2;
  return (
    <div className="absolute inset-0" style={{ containerType: "size" }}>
      <div className={`absolute inset-0 ${className}`} style={{ background: `radial-gradient(110% 90% at 25% 15%, ${p.to} 0%, ${p.from} 72%)` }}>
        <div className="absolute inset-0 opacity-60" style={{ backgroundImage: `repeating-linear-gradient(135deg, ${p.accent}1f 0, ${p.accent}1f 1px, transparent 1px, transparent 14px)` }} />
      </div>
      <div className={fanClassName}><CoverFan samples={concurso.samples} name={concurso.name} count={count} fanW={fanW} wide={wide} /></div>
    </div>
  );
}

export function BannerName({ concurso, bottom = 17 }) {
  const lay = bannerLayout(concurso);
  const textW = concurso.banner_url ? 90 : lay.textW;
  const fit = concurso.banner_url
    ? fitText(lay.shown, { width: textW, charEm: 0.62, lineHeight: 1.12, maxSize: 7.2, minSize: 3.8, maxHeight: 30, maxLines: 3 })
    : lay.fit;
  return (
    <div className="absolute inset-0 pointer-events-none" style={{ containerType: "size" }}>
      <div className="absolute font-display font-black text-white tracking-tight line-clamp-3" style={{ left: "5cqw", width: `${textW}cqw`, bottom: `${bottom}cqw`, fontSize: `${fit.size}cqw`, lineHeight: 1.12 }} title={concurso.name} data-testid="banner-name">
        {lay.shown}
      </div>
    </div>
  );
}

export function ConcursoBanner({ c }) {
  const n = c.apostila_count;
  return (
    <Link to={`/concurso/${c.slug}`} className="group relative block aspect-[16/10] overflow-hidden bg-slate-900 border-b-4 border-amber-400 focus:outline-none focus:ring-4 focus:ring-amber-300" title={c.name} data-testid={`concurso-banner-${c.slug}`}>
      <BannerBackdrop concurso={c} />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
      <BannerName concurso={c} />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <div className="flex items-center justify-between gap-3 text-[11px] font-mono uppercase tracking-wider text-slate-200">
          <span className="inline-flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> {n} {n === 1 ? "apostila" : "apostilas"}{c.min_price != null && <> · a partir de {brl(c.min_price)}</>}</span>
          <span className="inline-flex items-center gap-1 text-amber-400 font-bold">Ver <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
        </div>
      </div>
    </Link>
  );
}
