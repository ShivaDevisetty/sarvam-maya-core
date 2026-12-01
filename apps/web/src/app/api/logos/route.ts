import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { brandDomain, brandSlug, isKnownBrandDomain, normalizeDomain } from "@/lib/brandLogos";
import { acceptLogo, isAllowedLogoHost, logoCandidates, logoSource } from "@/lib/logoProviders";
import { limited } from "@/lib/rateLimit";

// GET /api/logos?domain=netflix.com (the web app) or ?name=UPI/NETFLIX/123 (the phone app): a brand's logo for the
// signed-in account's own lists (ADR 0016). A brand on the list (data/brands.json), or a domain picked from the brand
// suggestions (any plain public domain, never a path or an address), is looked up through five sources
// in order (lib/logoProviders.ts: Logo.dev with the server-only NEXT_LOGO_DEV_TOKEN, theSVG, Simple Icons, CompanyEnrich,
// Google's favicon), each asked only for the brand's domain or icon name, so no merchant text and no key ever leaves
// the app. The first real logo wins; none, or no listed brand, is a 404 and the page shows its letter. The browser keeps
// a logo for 30 days and a definite "none" for a day; a source that timed out or failed makes it an uncached 503, so
// the next visit tries again. Each try gets at most 3 seconds and the whole request 20, well inside maxDuration.
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const deadline = Date.now() + 20_000;
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const asked = (params.get("domain") ?? "").slice(0, 100);
  // A domain (a listed brand, or one picked from /api/logos/search's suggestions) must be a plain public domain; a
  // name is looked up in the brand list on the server.
  const domain = asked ? normalizeDomain(asked) : brandDomain((params.get("name") ?? "").slice(0, 200));
  const none = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, max-age=86400" } });
  if (!domain) return none();
  const refused = await limited("logo", user.id);
  if (refused) return refused;

  let transient = false;
  // Icon libraries only for brands on the list (their short names are reliable there).
  for (const first of logoCandidates(domain, isKnownBrandDomain(domain) ? brandSlug(domain) : null, process.env.NEXT_LOGO_DEV_TOKEN)) {
    if (Date.now() > deadline - 500) { transient = true; break; }
    const got = await fetchLogo(first, deadline);
    if (got === "error") transient = true;
    if (!got || got === "error") continue;
    const bytes = new Uint8Array((await got.res.arrayBuffer().catch(() => null)) ?? new ArrayBuffer(0));
    const type = acceptLogo(got.res.headers.get("content-type") ?? "", bytes, got.url);
    if (!type) continue;
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=2592000, immutable",
        "X-Content-Type-Options": "nosniff",
        "X-Logo-Source": logoSource(first) ?? "unknown", // which of the five answered (lib/logoProviders.ts)
        // An SVG opened on its own runs nothing: no scripts, no outside loads (inside an <img> it never could).
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  }
  return transient ? new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } }) : none();
}

// One source: up to two redirects, each followed only if it stays on a known logo host (Google's favicons go to
// gstatic.com), so no answer can send the server anywhere else. null = the source has none; "error" = it timed out,
// failed or answered 5xx (worth asking again later).
async function fetchLogo(start: string, deadline: number): Promise<{ res: Response; url: string } | null | "error"> {
  let url = start;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedLogoHost(url)) return null;
    const wait = Math.min(3000, deadline - Date.now());
    if (wait < 200) return "error";
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(wait), cache: "no-store", headers: { Accept: "image/*" } }).catch(() => null);
    if (!res) return "error";
    if (res.ok) return { res, url };
    if (res.status >= 500 || res.status === 429) { void res.body?.cancel().catch(() => undefined); return "error"; }
    void res.body?.cancel().catch(() => undefined); // an answer we don't use: let its connection go
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!next) return null;
    url = new URL(next, url).toString();
  }
  return null;
}
