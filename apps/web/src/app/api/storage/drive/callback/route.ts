import { NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { isAdmin, isAuthorizedUser } from "@/lib/auth";
import { fieldKeyAcceptable } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";
import { connectDrive, driveRedirectUri, STATE_COOKIE } from "@/lib/storage/googleDrive";
import { returnUrl, unseal } from "@/lib/storage/oauthState";

export const runtime = "nodejs";

// GET /api/storage/drive/callback?code&state -> Google sends the account back here after consent. The signed state
// cookie from /connect says which account is connecting (the phone app's browser has no sign-in cookie), and its
// nonce must match `state`. Saves the connection as that account's own, then returns to the phone app
// (sarvixcore://oauth/callback?status=…) or to the page that manages that account's Drive (?drive=…).
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const cookie = unseal(request.cookies.get(STATE_COOKIE)?.value, "state", process.env.NEXTAUTH_SECRET);
  const account = cookie ? await prisma.user.findUnique({ where: { id: cookie.uid }, select: { id: true, role: true, isActive: true } }) : null;
  const to = { app: !!cookie?.app, admin: !!account && isAdmin(account.role) };
  const back = (result: Parameters<typeof returnUrl>[0]) => {
    // A relative Location works behind any proxy; the phone app's is its own scheme.
    const res = new NextResponse(null, { status: 303, headers: { Location: returnUrl(result, to) } });
    res.cookies.set(STATE_COOKIE, "", { path: "/api/storage/drive", maxAge: 0 });
    return res;
  };
  if (!cookie || q.get("state") !== cookie.nonce || !account?.isActive || !isAuthorizedUser(account.role)) {
    return back({ status: "error", reason: "The sign-in expired. Try Connect again." });
  }
  if (q.get("error") || !q.get("code")) return back({ status: "cancelled" });
  // Never store the Drive token under a fallback or (in production) a derived key (lib/fieldCrypto.ts).
  if (!fieldKeyAcceptable()) return back({ status: "error", reason: "This site has no proper encryption key set yet." });
  try {
    const drive = await connectDrive(q.get("code")!, driveRedirectUri(request.url), account.id);
    await audit(account.id, "data-storage", "drive.connect", drive.email);
    return back({ status: "connected" });
  } catch (e) {
    return back({ status: "error", reason: e instanceof Error ? e.message : "Couldn't connect" });
  }
}
