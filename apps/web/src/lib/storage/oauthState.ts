import { createHmac, timingSafeEqual } from "node:crypto";

// Signed, expiring tokens for connecting an account's Google Drive (ADR 0011), signed with NEXTAUTH_SECRET:
//   ticket  the phone app opens the system browser with it; that browser has no sign-in cookie, so the ticket says
//           which account is connecting (2 minutes); one use, and only the account's newest (`jti`, ticketClaim)
//   state   the httpOnly cookie between /connect and /callback: the account, the nonce Google must send back, and
//           whether to return to the phone app (10 minutes)
// No @/ imports, so check:storage can test it.
export type Ticket = { kind: "ticket"; uid: string; jti: string; exp: number };
export type ConnectState = { kind: "state"; uid: string; nonce: string; app: boolean; exp: number };
// Also used outside Drive: lib/trustedDevice.ts signs its cookie the same way.
export type TrustedDevice = { kind: "device"; uid: string; sv: number; exp: number };
type Token = Ticket | ConnectState | TrustedDevice;

export const TICKET_MS = 2 * 60_000;

// What /connect matches to use a ticket up (users.driveTicketId, cleared as it matches), or null for a ticket with no
// id: Prisma reads an undefined id as "any", which would let a ticket be used again. Only an active account matches, so
// one deactivated after asking for the ticket doesn't get as far as Google (/callback refuses it as well).
export const ticketClaim = (t: Ticket) => (typeof t.jti === "string" && t.jti ? { id: t.uid, driveTicketId: t.jti, isActive: true } : null);
export const STATE_MS = 10 * 60_000;

const mac = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function seal(data: Token, secret: string) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${mac(body, secret)}`;
}

// The token's data when the signature is right, it hasn't expired and it is of the expected kind; otherwise null.
export function unseal<K extends Token["kind"]>(token: string | null | undefined, kind: K, secret: string | undefined, now = Date.now()): Extract<Token, { kind: K }>| null {
  if (!token || !secret) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const want = Buffer.from(mac(body, secret)), got = Buffer.from(signature);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return data?.kind === kind && typeof data.uid === "string" && typeof data.exp === "number" && data.exp > now ? data : null;
  } catch {
    return null;
  }
}

// Where the browser goes once Google is done: back into the phone app, or the page the account manages Drive on.
export const APP_CALLBACK = "sarvixcore://oauth/callback";
export function returnUrl(result: { status: "connected" | "cancelled" | "error"; reason?: string }, to: { app: boolean; admin: boolean }) {
  const q = new URLSearchParams({ status: result.status, ...(result.reason ? { reason: result.reason } : {}) });
  if (to.app) return `${APP_CALLBACK}?${q}`;
  q.set("drive", result.status);
  q.delete("status");
  return to.admin ? `/settings?section=data&${q}` : `/account?${q}`;
}
