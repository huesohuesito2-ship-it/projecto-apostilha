import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CoverArt } from "@/components/CoverArt";
import { apostilaPath } from "@/lib/catalog";

const INTERVAL_MS = 10000;
const SLOTS = {
  0: { left: "21%", top: 0, width: "58%", rot: 0, z: 20, op: 1 },
  "-1": { left: "0%", top: 56, width: "50%", rot: -6, z: 10, op: 1 },
  1: { left: "50%", top: 32, width: "50%", rot: 6, z: 10, op: 1 },
};
const HIDDEN = { left: "21%", top: 24, width: "50%", rot: 0, z: 0, op: 0 };

function offsetOf(i, active, n) {
  let d = (i - active + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

export function HeroCarousel({ items }) {
  const list = items.slice(0, 20);
  const n = list.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef();

  useEffect(() => {
    if (n < 2 || paused) return undefined;
    timer.current = setTimeout(() => setActive((a) => (a + 1) % n), INTERVAL_MS);
    return () => clearTimeout(timer.current);
  }, [active, paused, n]);

  if (!n) return null;
  return (
    <div data-testid="hero-carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="relative mx-auto h-[360px] w-full max-w-[400px]">
        <div className="absolute inset-x-8 bottom-0 h-10 bg-black/50 blur-2xl rounded-full"></div>
        {list.map((a, i) => {
          const d = offsetOf(i, active, n);
          const s = n < 3 && d !== 0 ? (d < 0 ? SLOTS["-1"] : SLOTS[1]) : SLOTS[d] || HIDDEN;
          const visible = !!(n < 3 ? true : SLOTS[d]);
          const style = {
            left: s.left, top: s.top, width: s.width, zIndex: s.z, opacity: visible ? s.op : 0,
            transform: `rotate(${s.rot}deg)`, pointerEvents: visible ? "auto" : "none",
            transition: "left 1.1s cubic-bezier(.22,.8,.3,1), top 1.1s cubic-bezier(.22,.8,.3,1), width 1.1s cubic-bezier(.22,.8,.3,1), transform 1.1s cubic-bezier(.22,.8,.3,1), opacity .9s ease",
          };
          const cover = a.cover_url
            ? <img src={`${process.env.REACT_APP_BACKEND_URL}${a.cover_url}`} alt={a.title} className="w-full h-full object-cover" />
            : <CoverArt apostila={a} />;
          const cls = "absolute block aspect-[3/4] shadow-[0_30px_50px_-18px_rgba(0,0,0,0.85)] border border-white/10 overflow-hidden";
          return d === 0 ? (
            <Link key={a.id} to={apostilaPath(a)} className={cls} style={style} aria-label={a.title} data-testid={`hero-slide-${i}`} data-active="true">{cover}</Link>
          ) : (
            <button key={a.id} type="button" onClick={() => setActive(i)} className={cls} style={style} aria-label={`Mostrar ${a.title}`} tabIndex={visible ? 0 : -1} data-testid={`hero-slide-${i}`}>{cover}</button>
          );
        })}
      </div>
      <div className="mt-4 mx-auto max-w-[400px] bg-white text-slate-900 px-5 py-3 border-l-4 border-amber-400" data-testid="hero-badge">
        <div className="font-display font-black text-lg leading-none">PDF · Acesso imediato</div>
        <div className="text-[10px] font-mono uppercase tracking-[0.15em] text-slate-500 mt-1">Leitura online + download protegido</div>
      </div>
      {n > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 flex-wrap max-w-[400px] mx-auto" role="tablist" aria-label="Apostilas em destaque" data-testid="hero-dots">
          {list.map((a, i) => (
            <button key={a.id} type="button" role="tab" aria-selected={i === active} aria-label={`Apostila ${i + 1}: ${a.title}`} onClick={() => setActive(i)}
              className={`h-1.5 transition-all duration-300 ${i === active ? "w-7 bg-amber-400" : "w-3 bg-white/30 hover:bg-white/60"}`} data-testid={`hero-dot-${i}`} />
          ))}
        </div>
      )}
    </div>
  );
}
