// Brand autocomplete (ADR 0016): what /api/logos/search keeps from each source. Only a company's name and its domain
// come back to the app, never a source's logo address or anything carrying a key; the logo is then fetched through
// /api/logos like any other. No "@/" imports: brandLogos.check.ts runs this under plain ts-node.
import { normalizeDomain } from "./brandLogos";

export type BrandSuggestion = { name: string; domain: string };

// A source's answer → suggestions. Accepts a plain list (Clearbit's suggest), { data: [...] } (Logo.dev's search, per
// its docs) or { results: [...] }; keeps items with a usable name and domain, and drops everything else in them (Logo.dev
// sends a logo address carrying the publishable key, which is never passed on).
export function parseSuggestions(json: unknown): BrandSuggestion[] {
  const box = json && typeof json === "object" ? (json as { data?: unknown; results?: unknown }) : {};
  const list = Array.isArray(json) ? json : Array.isArray(box.data) ? box.data : Array.isArray(box.results) ? box.results : [];
  const out: BrandSuggestion[] = [];
  for (const item of list.slice(0, 20)) {
    if (!item || typeof item !== "object") continue;
    const { name, domain } = item as { name?: unknown; domain?: unknown };
    const d = typeof domain === "string" ? normalizeDomain(domain) : null;
    const n = typeof name === "string" ? name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) : "";
    if (d && n) out.push({ name: n, domain: d });
  }
  return out;
}

// The lists in order of trust (the app's own brand list first), one entry per domain, at most `limit`.
export function mergeSuggestions(lists: BrandSuggestion[][], limit: number): BrandSuggestion[] {
  const seen = new Set<string>();
  const out: BrandSuggestion[] = [];
  for (const list of lists) {
    for (const s of list) {
      if (seen.has(s.domain)) continue;
      seen.add(s.domain);
      out.push(s);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

// What someone typed, as a search: trimmed, single-spaced, at most 50 characters; null when shorter than 2.
export function searchQuery(raw: string | null): string | null {
  // Cut at 50 whole characters, so an emoji is never split in half.
  const q = Array.from((raw ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, 50).join("").trim();
  return q.length >= 2 ? q : null;
}
