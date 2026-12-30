import { brl } from "@/lib/api";
import { hasDiscount, discountPct } from "@/lib/catalog";

/** Shows "de R$ X por R$ Y" when original_price > price. size: sm | md | lg */
export function PriceTag({ a, size = "md", testid }) {
  const big = { sm: "text-lg", md: "text-2xl", lg: "text-4xl" }[size];
  const disc = hasDiscount(a);
  return (
    <div data-testid={testid}>
      {disc && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>de <s data-testid={testid ? `${testid}-original` : undefined}>{brl(a.original_price)}</s></span>
          <span className="bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 text-[10px] rounded-md">-{discountPct(a)}%</span>
        </div>
      )}
      <div className={`font-display font-black ${big} text-slate-900 leading-tight`}>
        {disc && <span className="text-xs font-sans font-semibold text-slate-500 mr-1">por</span>}
        {brl(a.price)}
      </div>
    </div>
  );
}
