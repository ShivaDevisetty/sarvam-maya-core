import { prisma } from "@/lib/prisma";
import { type RiskLevel } from "./risk";

// The vault's session state, tracked in memory with a 10-minute idle lock.
export const IDLE_LOCK_MS = 10 * 60 * 1000;

export type Risk = { level: RiskLevel; reasons: string[]; strength: string };
type State = { users: Set<string>; lastActivity: number; risk: Map<string, Risk> };
const g = globalThis as { __vaultShared?: State | null };

const state = () => g.__vaultShared ?? null;

export function touch(userId: string) {
  const s = (g.__vaultShared ??= { users: new Set(), lastActivity: Date.now(), risk: new Map() });
  s.users.add(userId);
  s.lastActivity = Date.now();
}

export const isIdle = () => {
  const s = state();
  return !s || Date.now() - s.lastActivity > IDLE_LOCK_MS;
};

export const isOpenFor = (userId: string) => !isIdle() && !!state()?.users.has(userId);
export const anyoneUnlocked = () => !isIdle() && !!state()?.users.size;
export const riskFor = (itemId: string) => state()?.risk.get(itemId) ?? null;

export function setItemRisk(itemId: string, r: Risk) {
  const s = (g.__vaultShared ??= { users: new Set(), lastActivity: Date.now(), risk: new Map() });
  s.risk.set(itemId, r);
}

export async function lockVault(userId: string | null, why: "button" | "idle" | "signout") {
  const s = state();
  if (why === "signout" && s) {
    s.users.delete(userId ?? "");
    if (s.users.size) return;
  }
  g.__vaultShared = null;
  if (userId) {
    await prisma.vaultActivity.create({ data: { userId, action: "lock", note: why } }).catch(() => undefined);
  }
}
