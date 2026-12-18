const DASH = /^[–—-]$/;

export function tokenize(text) {
  const out = [];
  for (const w of String(text || "").split(/\s+/).filter(Boolean)) {
    if (DASH.test(w) && out.length) out[out.length - 1] += ` ${w}`;
    else out.push(w);
  }
  return out;
}

export function wrapWords(words, maxChars) {
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ` ${w}`;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  // avoid a line ending with a lone short connector ("de", "da", "e"...): move it to the next line when it fits
  for (let i = 0; i < lines.length - 1; i++) {
    const m = lines[i].match(/^(.*\s)(\S{1,3})$/);
    if (m && /^(de|da|do|das|dos|e|em|a|o|para|por)$/i.test(m[2]) && (m[2].length + 1 + lines[i + 1].length) <= maxChars) {
      lines[i] = m[1].trim();
      lines[i + 1] = `${m[2]} ${lines[i + 1]}`;
    }
  }
  return lines;
}

// Largest font size (in the caller's unit) where whole words wrap into the box without cutting any word.
export function fitText(text, { width, charEm, lineHeight, maxSize, minSize, maxHeight, maxLines, capByLines, step = 0.25 }) {
  const words = tokenize(text);
  const longest = Math.max(1, ...words.map((w) => w.length));
  for (let s = maxSize; s >= minSize - 1e-6; s -= step) {
    const maxChars = Math.floor(width / (charEm * s));
    if (longest > maxChars) continue;
    const lines = wrapWords(words, maxChars);
    if (lines.length > maxLines) continue;
    if (capByLines && s > capByLines(lines.length)) continue;
    if (lines.length * lineHeight * s > maxHeight) continue;
    return { size: s, lines, truncated: false };
  }
  const maxChars = Math.max(Math.floor(width / (charEm * minSize)), longest);
  const lines = wrapWords(words, maxChars);
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines) kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, "")}…`;
  return { size: minSize, lines: kept, truncated: lines.length > maxLines };
}

export const displayName = (org, shortName) => (shortName || "").trim() || (org || "").trim();
