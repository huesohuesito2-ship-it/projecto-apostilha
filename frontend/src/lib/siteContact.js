import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const EMPTY = { support_email: "", whatsapp: "", company: "", instagram: "" };
let cache = null;
let inflight = null;

export function invalidateSiteContact() { cache = null; inflight = null; }

export function useSiteContact() {
  const [data, setData] = useState(cache || EMPTY);
  useEffect(() => {
    if (cache) { setData(cache); return undefined; }
    let alive = true;
    inflight = inflight || api.get("/public/site-contact").then((r) => { cache = { ...EMPTY, ...r.data }; return cache; }).catch(() => EMPTY);
    inflight.then((d) => { if (alive) setData(d); });
    return () => { alive = false; };
  }, []);
  return data;
}

export const whatsappLink = (v) => {
  const d = String(v || "").replace(/\D/g, "");
  return d ? `https://wa.me/${d}` : "";
};

export const instagramLink = (v) => {
  const s = String(v || "").trim();
  if (!s) return { href: "", label: "" };
  const m = s.match(/instagram\.com\/([^/?#\s]+)/i);
  const handle = (m ? m[1] : s).replace(/^@/, "");
  if (!/^[A-Za-z0-9._]+$/.test(handle)) return { href: "", label: "" };
  return { href: `https://instagram.com/${handle}`, label: `@${handle}` };
};
