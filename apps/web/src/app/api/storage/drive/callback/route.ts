import { NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { storageUser } from "@/lib/storage/guard";
import { connectDrive, driveRedirectUri, STATE_COOKIE } from "@/lib/storage/googleDrive";

export const runtime = "nodejs";

// GET /api/storage/drive/callback?code&state -> Google sends the admin back here after consent. Saves the
// connection, then returns to Settings > Data & Storage with ?drive=connected or ?drive=error&reason=...
export async function GET(request: NextRequest) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const q = request.nextUrl.searchParams;
  const back = (query: string) => {
    // A relative Location works behind any proxy.
    const res = new NextResponse(null, { status: 303, headers: { Location: `/settings?section=data&${query}` } });
    res.cookies.set(STATE_COOKIE, "", { path: "/api/storage/drive", maxAge: 0 });
    return res;
  };
  const state = q.get("state"), expected = request.cookies.get(STATE_COOKIE)?.value;
  if (!state || !expected || state !== expected) return back("drive=error&reason=" + encodeURIComponent("The sign-in expired. Try Connect again."));
  if (q.get("error") || !q.get("code")) return back("drive=cancelled");
  try {
    const drive = await connectDrive(q.get("code")!, driveRedirectUri(request.url));
    await audit(auth.userId, "data-storage", "drive.connect", drive.email);
    return back("drive=connected");
  } catch (e) {
    return back("drive=error&reason=" + encodeURIComponent(e instanceof Error ? e.message : "Couldn't connect"));
  }
}
