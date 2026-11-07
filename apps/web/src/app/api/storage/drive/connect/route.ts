import { randomBytes } from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { fieldKeyAcceptable } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";
import { json } from "@/lib/storage/guard";
import { authUrl, driveConfigured, driveRedirectUri, STATE_COOKIE } from "@/lib/storage/googleDrive";
import { seal, STATE_MS, ticketClaim, unseal, type Ticket } from "@/lib/storage/oauthState";

// GET /api/storage/drive/connect            the signed-in account (admin or member) connects its own Drive
// GET /api/storage/drive/connect?ticket=…   the same from the phone app's system browser, which has no sign-in
//                                           cookie: the ticket (POST /api/storage/drive/ticket, 2 minutes, one use)
//                                           names the account
// -> Google's consent page. A signed, httpOnly state cookie carries the account and a random nonce that must come
// back to /callback unchanged, so another site can't complete a connection for this account.
export async function GET(request: Request) {
  const secret = process.env.NEXTAUTH_SECRET;
  const ticket = new URL(request.url).searchParams.get("ticket");
  const expired = () => json({ error: "This link has expired. Go back to the app and tap Connect again." }, 401);
  let uid: string | undefined, opened: Ticket | null = null;
  if (ticket) {
    opened = unseal(ticket, "ticket", secret);
    if (!opened) return expired();
    uid = opened.uid;
  } else {
    const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !isAuthorizedUser(user.role)) return json({ error: "Unauthorized" }, 401);
    uid = user.id;
  }
  if (!driveConfigured() || !secret) return json({ error: "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and NEXTAUTH_SECRET first (docs/deploy.md)" }, 503);
  // The Drive token is stored encrypted; never under a fallback or (in production) a derived key (lib/fieldCrypto.ts).
  if (!fieldKeyAcceptable()) return json({ error: "Set FIELD_ENCRYPTION_KEY to 32 random bytes of base64 first (docs/deploy.md)" }, 503);
  // Use the ticket up, in one statement, so two browsers opening the same link can't both go on to Google.
  if (opened) {
    const claim = ticketClaim(opened);
    if (!claim || (await prisma.user.updateMany({ where: claim, data: { driveTicketId: null } })).count !== 1) return expired();
  }
  const nonce = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(driveRedirectUri(request.url), nonce));
  res.cookies.set(STATE_COOKIE, seal({ kind: "state", uid, nonce, app: !!ticket, exp: Date.now() + STATE_MS }, secret), {
    httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/storage/drive", maxAge: STATE_MS / 1000,
  });
  return res;
}
