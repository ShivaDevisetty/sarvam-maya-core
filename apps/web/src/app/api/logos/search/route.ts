import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { searchBrands } from "@/lib/brandLogos";
import { mergeSuggestions, parseSuggestions, searchQuery, type BrandSuggestion } from "@/lib/brandSearch";

// GET /api/logos/search?q=swi&limit=6 → { results: [{ name, domain }] }: brand suggestions while typing a merchant
// (ADR 0016). The app's own brand list answers first, with no outside call; when it has fewer than `limit`, the typed
// text (2 to 50 characters; the owner approved sending it) goes to Logo.dev's search (only with the server-only
// LOGO_DEV_SECRET_KEY; by prefix, then by best match when that finds nothing) and to Clearbit's free suggest service
// at the same time, 2.5 seconds per call. Only names and domains come back, never a source's addresses or keys; logos
// are fetched through /api/logos. The browser keeps an answer an hour.
// Logo.dev's search address is from the owner's spec and unchecked against its docs; a wrong one just adds nothing.
export const maxDuration = 15;

export async function GET(req: NextRequest) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = searchQuery(req.nextUrl.searchParams.get("q"));
  const asked = Number(req.nextUrl.searchParams.get("limit"));
  const limit = Number.isInteger(asked) && asked >= 1 && asked <= 6 ? asked : 6;
  const reply = (results: BrandSuggestion[]) => NextResponse.json({ results }, { headers: { "Cache-Control": "private, max-age=3600" } });
  if (!q) return reply([]);

  const lists: BrandSuggestion[][] = [searchBrands(q, limit)];
  const filled = () => mergeSuggestions(lists, limit).length >= limit;

  // Both outside sources at once (2.5 seconds, or 5 when Logo.dev's best-match search follows), merged in trust order:
  // Logo.dev's before Clearbit's.
  if (!filled()) {
    const secret = process.env.LOGO_DEV_SECRET_KEY;
    lists.push(...(await Promise.all([
      secret ? fromLogoDev(q, limit, secret) : Promise.resolve([]),
      fromSource(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(q)}`).then((r) => r ?? []),
    ])));
  }

  return reply(mergeSuggestions(lists, limit));
}

// Logo.dev's search: by typed prefix first, and by best match only when the prefix search answered with nothing (a
// failed or slow one isn't asked again), 2.5 seconds each.
async function fromLogoDev(q: string, limit: number, secret: string): Promise<BrandSuggestion[]> {
  const url = (method: string) => `https://api.logo.dev/v2/search?q=${encodeURIComponent(q)}&method=${method}&limit=${limit}`;
  const auth = { Authorization: `Bearer ${secret}` };
  const typeahead = await fromSource(url("typeahead"), auth);
  if (typeahead === null) return [];
  return typeahead.length ? typeahead : (await fromSource(url("match"), auth)) ?? [];
}

// One outside source: JSON within 2.5 seconds, no redirects, at most 64 KB. null when it failed (anything else).
async function fromSource(url: string, headers: Record<string, string> = {}): Promise<BrandSuggestion[] | null> {
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500) }).catch(() => null);
  if (!res?.ok || !(res.headers.get("content-type") ?? "").includes("json")) return null;
  if (Number(res.headers.get("content-length") ?? 0) > 64 * 1024) { void res.body?.cancel().catch(() => undefined); return null; }
  const text = await res.text().catch(() => "");
  if (!text || text.length > 64 * 1024) return null;
  try {
    return parseSuggestions(JSON.parse(text));
  } catch {
    return null;
  }
}
