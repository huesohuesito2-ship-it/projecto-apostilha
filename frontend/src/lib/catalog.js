export const BADGES = {
  lancamento: { label: "Lançamento", cls: "bg-blue-700 text-white" },
  mais_vendida: { label: "Mais vendida", cls: "bg-slate-900 text-white" },
  edital_publicado: { label: "Edital publicado", cls: "bg-emerald-700 text-white" },
};

export const BADGE_OPTIONS = [
  { value: "", label: "Sem selo" },
  { value: "lancamento", label: "Lançamento" },
  { value: "mais_vendida", label: "Mais vendida" },
  { value: "edital_publicado", label: "Edital publicado" },
];

export function apostilaPath(a) {
  if (a?.org_slug && a?.role_slug) return `/concurso/${a.org_slug}/${a.role_slug}`;
  return `/apostilas/${a?.id}`;
}

export function hasDiscount(a) {
  return a?.original_price && Number(a.original_price) > Number(a.price);
}

export function discountPct(a) {
  if (!hasDiscount(a)) return 0;
  return Math.round((1 - Number(a.price) / Number(a.original_price)) * 100);
}

export function slugify(text) {
  return (text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 80);
}
