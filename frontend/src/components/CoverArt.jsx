// Generative cover art for apostilas — used when no cover_url is uploaded.
// Deterministic palette per organization for visual variety + consistency.

const PALETTES = [
  // [bg gradient from, bg to, accent, accent-light]
  { from: "#0f172a", to: "#1e293b", accent: "#fbbf24", soft: "rgba(251,191,36,0.10)" },   // navy + amber
  { from: "#7f1d1d", to: "#991b1b", accent: "#fde68a", soft: "rgba(254,202,87,0.12)" },   // wine + cream
  { from: "#064e3b", to: "#065f46", accent: "#fbbf24", soft: "rgba(251,191,36,0.10)" },   // forest + amber
  { from: "#312e81", to: "#3730a3", accent: "#fcd34d", soft: "rgba(252,211,77,0.10)" },   // indigo + gold
  { from: "#1e40af", to: "#1d4ed8", accent: "#fde047", soft: "rgba(253,224,71,0.10)" },   // royal + lemon
  { from: "#5b21b6", to: "#6d28d9", accent: "#fbbf24", soft: "rgba(251,191,36,0.10)" },   // purple + amber
  { from: "#0c4a6e", to: "#075985", accent: "#fcd34d", soft: "rgba(252,211,77,0.10)" },   // ocean + gold
  { from: "#831843", to: "#9d174d", accent: "#fde68a", soft: "rgba(254,230,138,0.10)" },  // rose + cream
  { from: "#14532d", to: "#166534", accent: "#facc15", soft: "rgba(250,204,21,0.10)" },   // jungle + yellow
  { from: "#1f2937", to: "#374151", accent: "#fbbf24", soft: "rgba(251,191,36,0.10)" },   // graphite + amber
];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function paletteFor(org) {
  return PALETTES[hashString(org || "default") % PALETTES.length];
}

export { paletteFor };

export function CoverArt({ apostila, year = "2026", className = "" }) {
  const p = paletteFor(apostila?.organization);
  const org = (apostila?.organization || "Concurso").trim();
  const role = apostila?.role_target || "";

  // Decide how to render the org: stacked if it has spaces, single line otherwise.
  const words = org.split(/\s+/);
  const isMultiword = words.length > 1;
  const longestWord = words.reduce((a, b) => (a.length >= b.length ? a : b), "");
  // Font size scales with the longest word (since that determines visual width)
  const refLen = longestWord.length;
  const fontSize =
    refLen > 12 ? "1.45rem" :
    refLen > 9  ? "1.85rem" :
    refLen > 6  ? "2.4rem"  :
    "3.2rem";

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, ${p.from} 0%, ${p.to} 100%)`,
      }}
      aria-hidden="true"
    >
      {/* subtle grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            `linear-gradient(${p.accent} 1px, transparent 1px), linear-gradient(90deg, ${p.accent} 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
        }}
      />
      {/* diagonal accent shapes */}
      <div className="absolute -right-8 -top-8 w-40 h-40 rotate-12" style={{ background: p.soft }} />
      <div className="absolute -left-12 bottom-0 w-56 h-24 -rotate-6" style={{ background: p.soft }} />

      <div className="relative h-full flex flex-col justify-between p-5">
        {/* Top: edition + format */}
        <div className="flex items-start justify-between gap-2">
          <span
            className="font-mono text-[9px] uppercase tracking-[0.2em] font-bold px-2 py-1"
            style={{ background: p.accent, color: p.from }}
          >
            Edição {year}
          </span>
          <span
            className="font-mono text-[9px] uppercase tracking-[0.2em] font-bold px-2 py-1 border"
            style={{ borderColor: `${p.accent}60`, color: p.accent }}
          >
            PDF
          </span>
        </div>

        {/* Center: organization */}
        <div className="flex flex-col items-start min-w-0">
          <div
            className="font-display font-black tracking-tighter leading-[0.85] uppercase break-words"
            style={{ color: p.accent, fontSize, maxWidth: "100%" }}
          >
            {isMultiword ? words.map((w, i) => (
              <div key={i}>{w}</div>
            )) : org}
          </div>
          {role && (
            <div
              className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] font-bold line-clamp-2"
              style={{ color: `${p.accent}cc` }}
            >
              {role}
            </div>
          )}
        </div>

        {/* Bottom: brand strip */}
        <div className="flex items-center justify-between border-t pt-3 gap-2" style={{ borderColor: `${p.accent}30` }}>
          <span className="font-display font-black tracking-tight text-sm" style={{ color: p.accent }}>
            ConcursoAprova
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.15em] hidden sm:inline" style={{ color: `${p.accent}aa` }}>
            Apostila Premium
          </span>
        </div>
      </div>
    </div>
  );
}
