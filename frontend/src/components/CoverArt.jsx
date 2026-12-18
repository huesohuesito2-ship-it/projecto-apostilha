// Editorial book-cover art used when an apostila has no uploaded cover.
// Palette is chosen by category (military, police, courts, tax, city hall...) for consistency.

import { fitText, displayName } from "@/lib/fitText";

const GOLD = "#c8a96a";

const CATEGORIES = [
  { test: /\b(pm|pmerj|pmdf|pmgo|pmsp|pmal|policia militar|polícia militar|cbm|bombeiro)/i, from: "#0e1a2b", to: "#18304d", accent: GOLD, soft: "rgba(200,169,106,0.10)" },
  { test: /(policia federal|polícia federal|prf|rodovi[aá]ria|\bpf\b)/i, from: "#0a1f3d", to: "#123a6b", accent: "#d9bf84", soft: "rgba(217,191,132,0.10)" },
  { test: /(policia civil|polícia civil|policia penal|polícia penal|\bpc-|\bpp-|penal)/i, from: "#16181d", to: "#2a2e37", accent: GOLD, soft: "rgba(200,169,106,0.09)" },
  { test: /(tribunal|\btj|\btrt|\btrf|\btre|justi[cç]a|jur[ií]dic|mp-|minist[eé]rio p)/i, from: "#3a1220", to: "#5a1d33", accent: "#dcc08a", soft: "rgba(220,192,138,0.10)" },
  { test: /(tcu|\btc[a-z]{0,2}\b|tribunal de contas|contas)/i, from: "#10333a", to: "#1a525c", accent: "#d6bc86", soft: "rgba(214,188,134,0.10)" },
  { test: /(fazenda|receita|sefaz|inss|banco|caixa|tribut)/i, from: "#0f2f27", to: "#18493c", accent: "#d4b878", soft: "rgba(212,184,120,0.10)" },
  { test: /(prefeitura|secretaria|munic|estado|governo|sedes)/i, from: "#1f2f3f", to: "#33485c", accent: "#d2b87c", soft: "rgba(210,184,124,0.10)" },
];
const FALLBACK = { from: "#1b212b", to: "#2c3544", accent: GOLD, soft: "rgba(200,169,106,0.09)" };

function paletteFor(org) {
  const hit = CATEGORIES.find((c) => c.test.test(org || ""));
  return hit || FALLBACK;
}

export { paletteFor };

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
  return Math.abs(h);
}

function patternFor(variant, color) {
  const c = `${color}1f`;
  if (variant === 0) return { backgroundImage: `repeating-linear-gradient(135deg, ${c} 0, ${c} 1px, transparent 1px, transparent 14px)` };
  if (variant === 1) return { backgroundImage: `repeating-radial-gradient(circle at 50% 120%, ${c} 0, ${c} 1px, transparent 1px, transparent 18px)` };
  if (variant === 2) return { backgroundImage: `radial-gradient(${c} 1px, transparent 1.5px)`, backgroundSize: "14px 14px" };
  return { backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: "22px 22px" };
}

export function CoverArt({ apostila, year = "2026", className = "" }) {
  const p = paletteFor(apostila?.organization);
  const org = (apostila?.organization || "Concurso").trim();
  const role = (apostila?.role_target || "").trim();
  const shown = displayName(org, apostila?.org_short_name) || "Concurso";
  const titleFit = fitText(shown.toUpperCase(), {
    width: 74, charEm: 0.8, lineHeight: 1.04, maxSize: 21, minSize: 3.4, maxHeight: 46, maxLines: 9,
    capByLines: (n) => (n > 2 ? 11 : n > 1 ? 15 : 21),
  });
  const roleFit = fitText(role.toUpperCase(), {
    width: 76, charEm: 0.82, lineHeight: 1.5, maxSize: 3.6, minSize: 2.2, maxHeight: 20, maxLines: 5,
  });
  const h = hashString(`${org}${role}`);
  const angle = 120 + (h % 5) * 18;

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${className}`}
      style={{
        containerType: "size",
        background: `radial-gradient(${110 + (h % 3) * 15}% 90% at ${25 + (h % 4) * 15}% ${15 + (h % 3) * 10}%, ${p.to} 0%, ${p.from} 72%)`,
      }}
      role="img"
      aria-label={`${org}${role ? ` — ${role}` : ""}`}
      title={`${org}${role ? ` — ${role}` : ""}`}
    >
      <div className="absolute inset-0" style={patternFor(h % 4, p.accent)} />
      <div className="absolute inset-0" style={{ background: `linear-gradient(${angle}deg, rgba(255,255,255,0.05), transparent 40%)` }} />
      {/* spine highlight */}
      <div className="absolute inset-y-0 left-0" style={{ width: "4.5cqmin", background: "linear-gradient(90deg, rgba(0,0,0,0.38), rgba(255,255,255,0.07) 70%, rgba(0,0,0,0.12))" }} />
      {/* vignette */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(90% 80% at 50% 45%, transparent 55%, rgba(0,0,0,0.35) 100%)" }} />
      {/* double hairline frame */}
      <div className="absolute" style={{ inset: "5cqmin", border: `1px solid ${p.accent}66` }} />
      <div className="absolute" style={{ inset: "6.5cqmin", border: `1px solid ${p.accent}26` }} />

      <div className="relative h-full flex flex-col items-center justify-between text-center" style={{ padding: "10cqmin 9cqmin 9cqmin" }}>
        <div className="flex flex-col items-center" style={{ gap: "2cqmin" }}>
          <img src="/brand/logo.png" alt="" style={{ height: "11cqmin", width: "11cqmin", objectFit: "contain", filter: "brightness(0) invert(1)", opacity: 0.9 }} />
          <div style={{ color: p.accent, fontSize: "3.3cqmin", letterSpacing: "0.3em", fontFamily: "'IBM Plex Mono', monospace", textTransform: "uppercase" }}>
            Edição {year}
          </div>
        </div>

        <div className="flex flex-col items-center min-w-0 w-full">
          <div
            style={{
              color: "#f7f1e3", fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 800,
              fontSize: `${titleFit.size}cqw`, lineHeight: 1.04, letterSpacing: "0.01em", textTransform: "uppercase", maxWidth: "100%",
            }}
            data-testid="cover-title"
          >
            {titleFit.lines.map((w, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{w}</div>)}
          </div>
          <div style={{ width: "14cqmin", height: 1, background: p.accent, margin: "3.5cqmin 0 2.5cqmin" }} />
          {role && (
            <div style={{ color: p.accent, fontSize: `${roleFit.size}cqw`, letterSpacing: "0.2em", fontFamily: "'IBM Plex Mono', monospace", textTransform: "uppercase", lineHeight: 1.5, maxWidth: "92%" }} data-testid="cover-role">
              {roleFit.lines.map((w, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{w}</div>)}
            </div>
          )}
        </div>

        <div style={{ color: "#f7f1e3b3", fontSize: "3.1cqmin", letterSpacing: "0.26em", fontFamily: "'IBM Plex Mono', monospace", textTransform: "uppercase" }}>
          Guia completo · PDF
        </div>
      </div>
    </div>
  );
}
