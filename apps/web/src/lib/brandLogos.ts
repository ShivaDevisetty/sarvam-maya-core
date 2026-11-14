// Brand logos for merchants, banks and subscriptions (ADR 0016). Only names on this list get a logo, and only the
// brand's public web address ever leaves the app: /api/logos fetches it from Logo.dev with the server's token. Any other
// name (a local shop, a person, an employer) shows a letter monogram and is never sent anywhere.
// No "@/" imports: brandLogos.check.ts runs this under plain ts-node.

import BRAND_LIST from "../data/brands.json";

// The brand list lives in data/brands.json (about 600 brands in 19 groups), one entry per brand:
// [display name, domain, icon-library slug ("" = the domain's first word), ...other names and short forms].
// The Flutter app gets a generated copy (scripts/brands-dart.mjs, checked by check:brandlogos). Compiled on first use.
type Brand = { name: string; domain: string; slug: string; keys: string[] };

// Names that are everyday words or two letters are a brand only when they're the whole name, so "Wise cafe" or
// "Max Hospital" don't wear a bank's or a streamer's logo.
const WHOLE_NAME_ONLY = new Set([
  "wise", "cred", "ally", "box", "ring", "calm", "match", "make", "linear", "render", "railway", "kick", "signal", "threads",
  "medium", "max", "gap", "aisle", "raya", "rover", "pods", "hinge", "cursor", "unity", "brilliant", "scaler", "delta",
  "southwest", "progressive", "farmers", "booking", "monday", "apartments", "pray", "fly", "itch", "battle", "proton",
  "neon", "lemonade", "titan", "boots", "crunch", "whoop", "spectrum", "sentry", "pw", "lic", "ups",
]);

let compiled: { brands: Brand[]; byDomain: Map<string, Brand>; matchers: { key: string; brand: Brand; whole: boolean }[] } | null = null;
function list() {
  if (compiled) return compiled;
  const brands = (BRAND_LIST as string[][]).map(([name, domain, slug, ...aliases]) => ({
    name, domain, slug: slug || domain.split(".")[0].replace(/[^a-z0-9]/g, ""),
    keys: Array.from(new Set([name, ...aliases].map((k) => k.toLowerCase()))),
  }));
  const byDomain = new Map<string, Brand>();
  const byKey = new Map<string, Brand>();
  for (const b of brands) {
    if (!byDomain.has(b.domain)) byDomain.set(b.domain, b);
    for (const k of b.keys) if (!byKey.has(k)) byKey.set(k, b);
  }
  // Names as they look after cleanMerchantName ("Booking.com" → "booking"), longest first, so "bank of america" wins
  // over a shorter name inside it.
  const matchers = Array.from(byKey, ([k, brand]) => {
    const key = cleanMerchantName(k).toLowerCase();
    return { key, brand, whole: key.length <= 2 || WHOLE_NAME_ONLY.has(key) };
  }).filter((m) => m.key).sort((a, b) => b.key.length - a.key.length);
  return (compiled = { brands, byDomain, matchers });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A raw statement line → the merchant: drops payment rails (UPI/, NEFT-, ACH, POS…), web suffixes (.com, .in),
// reference and terminal numbers (#1234, *9821, 1234567890) and extra spaces.
export function cleanMerchantName(raw: string): string {
  let s = (raw ?? "").trim();
  for (let i = 0; i < 3; i++) s = s.replace(/^(UPI|NEFT|IMPS|RTGS|ACH|POS|DEBIT|CREDIT|PURCHASE|PMT|AUTOPAY|RECURRING|BIL|INB|MB|WWW\.)(?=[\s\-\/:*.])[\s\-\/:*.]*/i, "");
  return s
    .replace(/\.(com|in|co\.in|co\.uk|net|org|io|app|ai)\b/gi, "")
    .replace(/[\/*#|_]+/g, " ")
    .replace(/(^|\s)-+|-+(\s|$)/g, " ")
    .split(/\s+/)
    .filter((word) => word && !/\d{3,}/.test(word))
    .join(" ")
    .trim();
}

// The brand's domain for a name, or null (unknown names keep their monogram and never leave the app).
// Remembered per name (lists re-render on every keystroke in their search), up to 2,000 names.
const seen = new Map<string, string | null>();
export function brandDomain(name: string): string | null {
  const raw = name ?? "";
  const known = seen.get(raw);
  if (known !== undefined) return known;
  const found = lookup(raw);
  if (seen.size >= 2000) seen.clear();
  seen.set(raw, found);
  return found;
}

function lookup(name: string): string | null {
  const lower = cleanMerchantName(name).toLowerCase();
  if (lower.length < 2) return null;
  const { matchers } = list();
  for (const { key, brand, whole } of matchers) {
    if (whole ? lower === key : lower.includes(key) && new RegExp(`(^|[^a-z0-9])${escape(key)}($|[^a-z0-9])`).test(lower)) return brand.domain;
  }
  return null;
}

// The icon libraries' name for a brand (Simple Icons, theSVG): the list's slug, or the domain's first word.
export const brandSlug = (domain: string) => list().byDomain.get(domain)?.slug ?? domain.split(".")[0].replace(/[^a-z0-9]/g, "");

// Suggestions from the list for what someone has typed so far ("sw" → Swiggy), at once and without leaving the app:
// names starting with it first, then names with a word starting with it, then (from 4 letters, so "qua" isn't Square
// Enix but "trip" is MakeMyTrip) names containing it; one per brand, shortest name first, shown under the brand's own name. Well under a
// millisecond for the whole list.
export function searchBrands(query: string, limit = 6): { name: string; domain: string }[] {
  const q = (query ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (Array.from(q).length < 2) return [];
  const best = new Map<string, { brand: Brand; rank: number; len: number; order: number }>();
  list().brands.forEach((brand, order) => {
    for (const key of brand.keys) {
      const rank = key.startsWith(q) ? 0 : key.split(/[\s&+.\-']+/).some((w) => w.startsWith(q)) ? 1 : q.length >= 4 && key.includes(q) ? 2 : -1;
      if (rank < 0) continue;
      const had = best.get(brand.domain);
      if (!had || rank < had.rank || (rank === had.rank && key.length < had.len)) best.set(brand.domain, { brand, rank, len: key.length, order });
    }
  });
  return Array.from(best.values())
    .sort((a, b) => a.rank - b.rank || a.len - b.len || a.order - b.order)
    .slice(0, limit)
    .map(({ brand }) => ({ name: brand.name, domain: brand.domain }));
}

// A public company's web address as suggested by an autocomplete source or picked by someone: lower case, no "www.",
// letters, digits and hyphens in dot-separated parts, ending in a letter-only top-level domain. Anything else (paths,
// ports, addresses, "localhost") is refused, so a logo source is never asked for anything but a domain.
export function normalizeDomain(raw: string): string | null {
  const d = (raw ?? "").trim().toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d) ? d : null;
}

// Whether a domain is one of the list's (the route fetches nothing else).
export const isKnownBrandDomain = (domain: string) => list().byDomain.has(domain);

// The monogram: the first letter or digit of the cleaned name, and which of five tints it sits on (the same every time).
export function monogram(name: string): { initial: string; tint: number } {
  const cleaned = cleanMerchantName(name) || (name ?? "").trim();
  const initial = (cleaned.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  let hash = 0;
  for (const ch of cleaned.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return { initial, tint: Math.abs(hash) % 5 };
}
