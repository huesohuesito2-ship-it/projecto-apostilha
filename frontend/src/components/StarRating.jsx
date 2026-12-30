import { Star } from "lucide-react";

export function StarRating({ value = 0, count = 0, size = "sm", showCount = true, onChange = null }) {
  const sizeClass = size === "lg" ? "h-6 w-6" : size === "md" ? "h-5 w-5" : "h-4 w-4";
  const stars = [1, 2, 3, 4, 5];
  if (!onChange && !value) return showCount ? <span className="text-xs font-mono uppercase tracking-wider text-slate-500">Sem avaliações</span> : null;
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex" role={onChange ? "radiogroup" : "img"} aria-label={onChange ? "Avaliar de 1 a 5 estrelas" : `${value} de 5 estrelas`}>
        {stars.map((s) => {
          const filled = s <= Math.round(value);
          if (onChange) {
            return (
              <button key={s} type="button" onClick={() => onChange(s)} className="p-0.5" data-testid={`star-input-${s}`} aria-label={`${s} estrela${s > 1 ? "s" : ""}`}>
                <Star className={`${sizeClass} ${filled ? "fill-amber-400 text-amber-400" : "text-slate-300"} hover:text-amber-400 transition-colors`} />
              </button>
            );
          }
          return <Star key={s} className={`${sizeClass} ${filled ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} aria-hidden="true" />;
        })}
      </div>
      {showCount && (
        <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
          {value > 0 ? `${value.toFixed(1)} (${count})` : "Sem avaliações"}
        </span>
      )}
    </div>
  );
}
