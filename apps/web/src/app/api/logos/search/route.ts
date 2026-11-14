import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { searchBrands } from "@/lib/brandLogos";
import { mergeSuggestions, parseSuggestions, searchQuery, type BrandSuggestion } from "@/lib/brandSearch";

// GET /api/logos/search?q=swi&limit=6 → { results: [{ name, domain }] }: brand suggestions while typing a merchant
// (ADR 0016). The app's own brand list answers first, with no outside call; when it has fewer than `limit`, the typed
// text (2 to 50 characters; the owner approved sending it) goes to Logo.dev's search (only with the server-only
// LOGO_DEV_SECRET_KEY) and then to Clearbit's free suggest service, each with 2.5 seconds. Only names and domains come
// back, never a source's addresses or keys; logos are fetched through /api/logos. The browser keeps an answer an hour.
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

  // Both outside sources at once (2.5 seconds at most), merged in trust order: Logo.dev's before Clearbit's.
  if (!filled()) {
    const secret = process.env.LOGO_DEV_SECRET_KEY;
    lists.push(...(await Promise.all([
      secret ? fromSource(`https://api.logo.dev/v2/search?q=${encodeURIComponent(q)}&method=typeahead&limit=${limit}`, { Authorization: `Bearer ${secret}` }) : Promise.resolve([]),
      fromSource(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(q)}`),
    ])));
  }

  return reply(mergeSuggestions(lists, limit));
}

// One outside source: JSON within 2.5 seconds, no redirects, at most 64 KB; anything else counts as no suggestions.
async function fromSource(url: string, headers: Record<string, string> = {}): Promise<BrandSuggestion[]> {
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500) }).catch(() => null);
  if (!res?.ok || !(res.headers.get("content-type") ?? "").includes("json")) return [];
  if (Number(res.headers.get("content-length") ?? 0) > 64 * 1024) { void res.body?.cancel().catch(() => undefined); return []; }
  const text = await res.text().catch(() => "");
  if (!text || text.length > 64 * 1024) return [];
  try {
    return parseSuggestions(JSON.parse(text));
  } catch {
    return [];
  }
}
