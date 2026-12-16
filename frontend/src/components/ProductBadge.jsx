import { BADGES } from "@/lib/catalog";

export function ProductBadge({ badge, className = "", testid }) {
  const b = BADGES[badge];
  if (!b) return null;
  return (
    <span
      className={`inline-flex items-center text-[10px] font-mono uppercase tracking-[0.14em] font-bold px-2.5 py-1 ${b.cls} ${className}`}
      data-testid={testid}
    >
      {b.label}
    </span>
  );
}
