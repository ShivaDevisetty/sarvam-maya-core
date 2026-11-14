import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { brandDomain, isKnownBrandDomain } from "@/lib/brandLogos";

// GET /api/logos?domain=netflix.com (the web app) or ?name=UPI/NETFLIX/123 (the phone app): a brand's logo for the
// signed-in account's own lists (ADR 0016). Only domains on lib/brandLogos.ts's list are fetched, from Logo.dev with the
// server's NEXT_LOGO_DEV_TOKEN, so the token stays on the server and no merchant text ever leaves the app. Anything else,
// or no token, is a 404 and the page shows its letter monogram. The browser keeps a logo for 30 days.
const MAX_BYTES = 256 * 1024; // a 128px logo is a few KB; anything bigger isn't a logo

export async function GET(req: NextRequest) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const asked = (params.get("domain") ?? "").slice(0, 100);
  const domain = asked ? (isKnownBrandDomain(asked) ? asked : null) : brandDomain((params.get("name") ?? "").slice(0, 200));
  const token = process.env.NEXT_LOGO_DEV_TOKEN;
  const none = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, max-age=86400" } });
  if (!domain || !token) return none();

  const upstream = await fetch(`https://img.logo.dev/${domain}?token=${encodeURIComponent(token)}&size=128&format=png&fallback=404`, {
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  }).catch(() => null);
  const type = upstream?.headers.get("content-type") ?? "";
  // Raster only: an SVG served from this origin could carry script.
  if (!upstream?.ok || !/^image\/(png|jpeg|webp)$/.test(type.split(";")[0].trim())) return none();
  const body = await upstream.arrayBuffer().catch(() => null);
  if (!body || body.byteLength > MAX_BYTES) return none();

  return new NextResponse(body, {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
