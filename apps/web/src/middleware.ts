import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/admins";

// Tells app/(dashboard)/layout.tsx which page is open, so it can keep a member on their own pages on the server. The
// header is set here on every page request, so a value the browser sent is overwritten.
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

// Everything but the API, Next's own files, the category pictures and Cashew's web build, none of which is a dashboard page. Paths with a
// dot stay in: a page id can have one, and a skipped path would let a header the browser sent through to the layout.
export const config = { matcher: ["/((?!api/|_next/|category-icons/|cashew/).*)"] };
