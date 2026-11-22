import bcrypt from "bcryptjs";
import { VIEW_PASSWORD_MIN } from "./viewPassword";
import { prisma } from "@/lib/prisma";

// The view password: asked before every Show / Copy / Change / old-version view / file open. Stored as an
// encrypted hash. Five wrong tries (view or master password) block that password for five minutes; every failure is
// logged in vault_activity.
export const MAX_ATTEMPTS = 5;
export const BLOCK_MS = 5 * 60 * 1000;

export type Check = { ok: true } | { ok: false; status: number; error: string };

async function row(userId: string) {
  return (await prisma.vaultViewSecret.findUnique({ where: { userId } })) ?? (await prisma.vaultViewSecret.create({ data: { userId } }));
}

const blocked = (until: Date | null) => (until && until.getTime() > Date.now() ? Math.ceil((until.getTime() - Date.now()) / 60000) : 0);

export async function hasViewPassword(userId: string) {
  return !!(await prisma.vaultViewSecret.findUnique({ where: { userId }, select: { viewPwHash: true } }))?.viewPwHash;
}

export async function checkViewPassword(userId: string, password: unknown, itemId: string | null): Promise<Check> {
  const r = await row(userId);
  if (!r.viewPwHash) return { ok: false, status: 409, error: "Set your view password first in Settings > Profile & Security." };
  const minutes = blocked(r.lockedUntil);
  if (minutes) return { ok: false, status: 429, error: `Too many wrong view passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  if (typeof password === "string" && password && (await bcrypt.compare(password, r.viewPwHash))) {
    if (r.failedAttempts) await prisma.vaultViewSecret.update({ where: { userId }, data: { failedAttempts: 0, lockedUntil: null } });
    return { ok: true };
  }
  const failed = r.failedAttempts + 1;
  await prisma.vaultViewSecret.update({ where: { userId }, data: failed >= MAX_ATTEMPTS ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + BLOCK_MS) } : { failedAttempts: failed } });
  await prisma.vaultActivity.create({ data: { userId, itemId, action: "failed-view-password" } });
  return { ok: false, status: 403, error: failed >= MAX_ATTEMPTS ? "Wrong view password. Blocked for 5 minutes." : `Wrong view password (${MAX_ATTEMPTS - failed} tries left).` };
}

export async function setViewPassword(userId: string, next: string, current: string | null): Promise<Check> {
  const r = await row(userId);
  if (r.viewPwHash) {
    const check = await checkViewPassword(userId, current, null);
    if (!check.ok) return check;
  }
  if (next.length < VIEW_PASSWORD_MIN) return { ok: false, status: 400, error: `Use at least ${VIEW_PASSWORD_MIN} characters.` };
  await prisma.vaultViewSecret.update({ where: { userId }, data: { viewPwHash: await bcrypt.hash(next, 10), failedAttempts: 0, lockedUntil: null } });
  return { ok: true };
}

// Master-password attempts are counted here too (the password itself is never stored).
export async function masterBlocked(userId: string) {
  return blocked((await row(userId)).masterLockedUntil);
}
export async function recordMasterResult(userId: string, ok: boolean) {
  const r = await row(userId);
  if (ok) { if (r.masterFailedAttempts) await prisma.vaultViewSecret.update({ where: { userId }, data: { masterFailedAttempts: 0, masterLockedUntil: null } }); return; }
  const failed = r.masterFailedAttempts + 1;
  await prisma.vaultViewSecret.update({ where: { userId }, data: failed >= MAX_ATTEMPTS ? { masterFailedAttempts: 0, masterLockedUntil: new Date(Date.now() + BLOCK_MS) } : { masterFailedAttempts: failed } });
  await prisma.vaultActivity.create({ data: { userId, action: "failed-master-password" } });
}
