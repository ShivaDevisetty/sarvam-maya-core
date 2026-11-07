import { seal, unseal } from "./storage/oauthState";

// A browser that has signed in to an account before, with "Remember me" ticked: a signed, httpOnly cookie, sent only to
// /api/auth, naming the account and its sessionVersion. POST /api/user/device sets it after sign-in; lib/auth.ts lets
// it past the per-email sign-in lock (never the per-IP one, and the password must still be right). Resetting the
// password or signing out everywhere bumps sessionVersion, which retires every such cookie. No @/ imports, so
// check:storage can test it.
export const DEVICE_COOKIE = "sarvix-device";
export const DEVICE_MS = 365 * 24 * 60 * 60_000;

export const deviceToken = (uid: string, sessionVersion: number, secret: string, now = Date.now()) =>
  seal({ kind: "device", uid, sv: sessionVersion, exp: now + DEVICE_MS }, secret);

// True when the request's cookies carry a valid device token for this account at its current sessionVersion.
export function trustedDevice(cookieHeader: string | undefined, account: { id: string; sessionVersion: number | null }, secret: string | undefined, now = Date.now()) {
  const raw = (cookieHeader ?? "").split(/;\s*/).find((c) => c.startsWith(`${DEVICE_COOKIE}=`))?.slice(DEVICE_COOKIE.length + 1);
  const device = unseal(raw, "device", secret, now);
  return !!device && device.uid === account.id && device.sv === (account.sessionVersion ?? 0);
}
