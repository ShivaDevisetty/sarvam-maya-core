import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { json, storageUser } from "@/lib/storage/guard";
import { authUrl, driveConfigured, driveRedirectUri, STATE_COOKIE } from "@/lib/storage/googleDrive";

// GET /api/storage/drive/connect -> Google's consent page. The random state, kept in a short-lived httpOnly cookie,
// must come back to /callback unchanged, so another site can't complete a connection for this account.
export async function GET(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  if (!driveConfigured()) return json({ error: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first (docs/deploy.md)" }, 503);
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(driveRedirectUri(request.url), state));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/storage/drive", maxAge: 600 });
  return res;
}
