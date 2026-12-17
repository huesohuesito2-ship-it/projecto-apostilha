// Brand logo component — single source of truth for the site logo.
//
// Variants:
//  - "full"      → logo image + "ConcursoAprova" + tagline (default, used in Header/Footer)
//  - "compact"   → logo image only (tight badge for sidebars / mobile)
//  - "stacked"   → logo image on top of stacked text (centered, used in AdminGate)
//
// Theme:
//  - "light"  → dark text on white background (default)
//  - "dark"   → light text on dark background (used in admin sidebar / footer)

export function Logo({ variant = "full", theme = "light", className = "", showTagline = true }) {
  const isDark = theme === "dark";
  const titleCls = isDark ? "text-white" : "text-slate-900";
  const taglineCls = isDark ? "text-slate-400" : "text-slate-500";

  const img = (
    <img
      src="/brand/logo.png"
      alt="ConcursoAprova"
      className={`object-contain ${variant === "compact" ? "h-12 w-12" : "h-10 w-10 sm:h-16 sm:w-16"}`}
      style={isDark ? { filter: "brightness(0) invert(1)" } : undefined}
    />
  );

  if (variant === "compact") {
    return <span className={`inline-flex items-center ${className}`} aria-label="ConcursoAprova">{img}</span>;
  }

  if (variant === "stacked") {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        <img src="/brand/logo.png" alt="ConcursoAprova" className="h-28 w-28 object-contain" style={isDark ? { filter: "brightness(0) invert(1)" } : undefined} />
        <div className={`font-display font-black tracking-tight text-2xl mt-2 ${titleCls}`}>
          ConcursoAprova
        </div>
        {showTagline && (
          <div className={`text-[10px] uppercase tracking-[0.25em] font-mono mt-1 ${taglineCls}`}>
            apostilas premium
          </div>
        )}
      </div>
    );
  }

  // full
  return (
    <span className={`inline-flex items-center gap-2 sm:gap-3 ${className}`}>
      {img}
      <span className="flex flex-col leading-tight">
        <span className={`font-display font-black text-base sm:text-2xl tracking-tight whitespace-nowrap ${titleCls}`}>ConcursoAprova</span>
        {showTagline && (
          <span className={`hidden sm:block text-[10px] uppercase tracking-[0.2em] font-mono ${taglineCls}`}>apostilas premium</span>
        )}
      </span>
    </span>
  );
}
