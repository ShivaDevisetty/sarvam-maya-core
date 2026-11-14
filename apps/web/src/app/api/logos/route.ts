import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { brandDomain, brandSlug, isKnownBrandDomain } from "@/lib/brandLogos";
import { acceptLogo, isAllowedLogoHost, logoCandidates } from "@/lib/logoProviders";

// GET /api/logos?domain=netflix.com (the web app) or ?name=UPI/NETFLIX/123 (the phone app): a brand's logo for the
// signed-in account's own lists (ADR 0016). Only brands on lib/brandLogos.ts's list are looked up, through five sources
// in order (lib/logoProviders.ts: Logo.dev with the server-only NEXT_LOGO_DEV_TOKEN, theSVG, Simple Icons, CompanyEnrich,
// Google's favicon), each asked only for the brand's domain or icon name, so no merchant text and no key ever leaves
// the app. The first real logo wins; none, or no listed brand, is a 404 and the page shows its letter. The browser keeps
// a logo for 30 days. At most 5 tries of 3 seconds, inside the function's time limit.
export async function GET(req: NextRequest) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const asked = (params.get("domain") ?? "").slice(0, 100);
  const domain = asked ? (isKnownBrandDomain(asked) ? asked : null) : brandDomain((params.get("name") ?? "").slice(0, 200));
  const none = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, max-age=86400" } });
  if (!domain) return none();

  for (const first of logoCandidates(domain, brandSlug(domain), process.env.NEXT_LOGO_DEV_TOKEN)) {
    const got = await fetchLogo(first);
    if (!got) continue;
    const bytes = new Uint8Array((await got.res.arrayBuffer().catch(() => null)) ?? new ArrayBuffer(0));
    const type = acceptLogo(got.res.headers.get("content-type") ?? "", bytes, got.url);
    if (!type) continue;
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=2592000, immutable",
        "X-Content-Type-Options": "nosniff",
        // An SVG opened on its own runs nothing: no scripts, no outside loads (inside an <img> it never could).
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  }
  return none();
}

// One source: up to two redirects, each followed only if it stays on a known logo host (Google's favicons go to
// gstatic.com), so no answer can send the server anywhere else.
async function fetchLogo(start: string): Promise<{ res: Response; url: string } | null> {
  let url = start;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedLogoHost(url)) return null;
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(3000), cache: "no-store", headers: { Accept: "image/*" } }).catch(() => null);
    if (!res) return null;
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) return null;
      url = new URL(next, url).toString();
      continue;
    }
    return res.ok ? { res, url } : null;
  }
  return null;
}
