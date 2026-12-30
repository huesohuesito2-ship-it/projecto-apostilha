import { Link } from "react-router-dom";
import { ArrowRight, Clock, ListChecks, Layers, Star } from "lucide-react";
import { brl } from "@/lib/api";
import { paletteFor } from "@/components/CoverArt";

export function SimuladoCard({ s, testid }) {
  const p = paletteFor(s.organization);
  return (
    <Link to={`/simulados/${s.id}`} className="group flex flex-col overflow-hidden bg-white border border-slate-200 hover:border-blue-700 hover:shadow-lg transition rounded-md" data-testid={testid}>
      <div className="relative p-6 text-white" style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}>
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: `repeating-linear-gradient(135deg, ${p.accent}22 0, ${p.accent}22 1px, transparent 1px, transparent 14px)` }} />
        <div className="relative">
          <div className="flex items-center justify-between gap-2 min-h-[26px]">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em]" style={{ color: p.accent }}>{s.organization || "Simulado"}</span>
            {s.price === 0 ? (
              <span className="bg-emerald-700 text-white text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-1 rounded-md" data-testid={`free-badge-${s.id}`}>Grátis</span>
            ) : s.is_featured ? (
              <span className="bg-blue-700 text-white text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-1 inline-flex items-center gap-1 rounded-md"><Star className="h-3 w-3 fill-current" /> Destaque</span>
            ) : null}
          </div>
          <h3 className="font-display font-bold text-lg leading-snug mt-5 min-h-[4.2rem] break-words" title={s.title}>{s.title}</h3>
          <div className="text-xs mt-2 text-white/70 break-words">{[s.role_target, s.banca && `Banca ${s.banca}`].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { icon: ListChecks, v: s.question_count, l: s.question_count === 1 ? "questão" : "questões" },
            { icon: Layers, v: s.disciplines.length, l: "disciplinas" },
            { icon: Clock, v: s.duration_minutes ? `${s.duration_minutes}min` : "livre", l: "tempo" },
          ].map((m) => (
            <div key={m.l} className="bg-slate-50 border border-slate-100 py-2.5">
              <m.icon className="h-4 w-4 mx-auto text-slate-500" aria-hidden="true" />
              <div className="font-display font-bold text-slate-900 text-sm mt-1">{m.v}</div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{m.l}</div>
            </div>
          ))}
        </div>
        <div className="mt-auto pt-5 flex items-center justify-between">
          <div className="font-display font-black text-xl text-slate-900">{s.price === 0 ? "Grátis" : brl(s.price)}</div>
          <span className="text-sm font-bold text-slate-900 inline-flex items-center gap-1 border-b-2 border-blue-600 pb-0.5 group-hover:gap-2 transition-all">
            {s.has_access ? "Fazer simulado" : "Ver simulado"} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
