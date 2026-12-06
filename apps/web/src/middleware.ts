import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/admins";
import { contentPolicy, newNonce, NONCE_HEADER } from "@/lib/csp";
import { refusesCrossSite } from "@/lib/originGuard";

// Pages: tells app/(dashboard)/layout.tsx which page is open, so it can keep a member on their own pages on the server.
// The header is set here on every page request, so a value the browser sent is overwritten. The same goes for the
// nonce: a new one for every page, in the policy the browser enforces and in the request, where Next and the layouts
// read it to mark their inline scripts (lib/csp.ts).
// API: refuses a cross-site browser request that would change something (lib/originGuard.ts), a second line behind
// the session cookie's SameSite=Lax. Every route still checks the session and role itself.
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    if (refusesCrossSite(request.method, pathname, request.headers.get("sec-fetch-site"))) {
      return NextResponse.json({ error: "Requests from other sites can't change anything here." }, { status: 403 });
    }
    return NextResponse.next();
  }
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, pathname);
  const nonce = newNonce();
  const policy = contentPolicy(nonce);
  headers.set(NONCE_HEADER, nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

// Everything but Next's own files, the category pictures and the app's icons (Solar sprites, app icons). Paths with a dot stay in: a page id can have one, and a
// skipped path would let a header the browser sent through to the layout.
export const config = { matcher: ["/((?!_next/|category-icons/|category-packs/|icons/).*)"] };
