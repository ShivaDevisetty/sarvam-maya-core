import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { fieldKeyStatus } from "@/lib/fieldCrypto";
import { json } from "@/lib/storage/guard";
import { driveConfigured } from "@/lib/storage/googleDrive";
import { seal, TICKET_MS } from "@/lib/storage/oauthState";

// POST /api/storage/drive/ticket -> { url } for the phone app to open in the system browser: /connect with a signed
// ticket naming this account, valid for 2 minutes. After Google, the browser returns to sarvixcore://oauth/callback.
// ponytail: the ticket isn't single-use (no table for it); its 2-minute life and httpOnly hand-off keep the window small.
export async function POST(request: Request) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return json({ error: "Unauthorized" }, 401);
  const secret = process.env.NEXTAUTH_SECRET;
  if (!driveConfigured() || !secret || fieldKeyStatus() === "missing") return json({ error: "Google Drive isn't set up on this site" }, 503);
  const base = (process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
  const ticket = seal({ kind: "ticket", uid: user.id, exp: Date.now() + TICKET_MS }, secret);
  return json({ url: `${base}/api/storage/drive/connect?${new URLSearchParams({ ticket })}`, expiresIn: TICKET_MS / 1000 });
}
