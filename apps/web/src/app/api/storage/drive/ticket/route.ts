import { randomBytes } from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { fieldKeyAcceptable } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";
import { json } from "@/lib/storage/guard";
import { driveConfigured } from "@/lib/storage/googleDrive";
import { seal, TICKET_MS } from "@/lib/storage/oauthState";

// POST /api/storage/drive/ticket -> { url } for the phone app to open in the system browser: /connect with a signed
// ticket naming this account, valid for 2 minutes and for one use: /connect clears users.driveTicketId as it accepts
// it, and a newer ticket replaces an older one. Otherwise someone else who opened the same link could attach their own
// Drive to this account and receive its uploads. After Google, the browser returns to sarvixcore://oauth/callback.
export async function POST(request: Request) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return json({ error: "Unauthorized" }, 401);
  const secret = process.env.NEXTAUTH_SECRET;
  if (!driveConfigured() || !secret || !fieldKeyAcceptable()) return json({ error: "Google Drive isn't set up on this site" }, 503);
  const base = (process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
  const jti = randomBytes(16).toString("base64url");
  await prisma.user.update({ where: { id: user.id }, data: { driveTicketId: jti } });
  const ticket = seal({ kind: "ticket", uid: user.id, jti, exp: Date.now() + TICKET_MS }, secret);
  return json({ url: `${base}/api/storage/drive/connect?${new URLSearchParams({ ticket })}`, expiresIn: TICKET_MS / 1000 });
}
