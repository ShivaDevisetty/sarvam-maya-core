import { prisma } from "@/lib/prisma";
import { Bw, type BwItem } from "./bw";
import { accountRisk, policyDays, scorePassword, type RiskLevel } from "./risk";
import { toAccount } from "./model";

// Per-admin vault state kept in this server's memory only: when the vault was last used (10-minute idle lock)
// and the risk results computed while it was unlocked. Passwords pass through computeRisk() and are dropped;
// only the levels and reasons are kept.
export const IDLE_LOCK_MS = 10 * 60 * 1000;
type State = { lastActivity: number; risk: Map<string, { level: RiskLevel; reasons: string[]; strength: string }>; computedAt: number };
const g = globalThis as { __vaultState?: Map<string, State> };
const states = (g.__vaultState ??= new Map());

export function touch(userId: string) {
  const s = states.get(userId);
  if (s) s.lastActivity = Date.now();
  else states.set(userId, { lastActivity: Date.now(), risk: new Map(), computedAt: 0 });
}
export function forget(userId: string) { states.delete(userId); }
export const riskFor = (userId: string, itemId: string) => states.get(userId)?.risk.get(itemId) ?? null;
export const isIdle = (userId: string) => { const s = states.get(userId); return !s || Date.now() - s.lastActivity > IDLE_LOCK_MS; };
export const activeUsers = () => [...states.keys()];

// Scores every item (current password + history count against every other item's passwords) and keeps the
// results. Called after unlock, sync and any password change.
export function computeRisk(userId: string, items: BwItem[]) {
  const owners = new Map<string, Set<string>>(); // password -> item ids using it (now or in history)
  for (const it of items) for (const pw of [it.login?.password, ...(it.passwordHistory ?? []).map((h) => h.password)]) {
    if (!pw) continue;
    if (!owners.has(pw)) owners.set(pw, new Set());
    owners.get(pw)!.add(it.id);
  }
  const risk = new Map<string, { level: RiskLevel; reasons: string[]; strength: string }>();
  for (const it of items) {
    const pw = it.login?.password ?? "";
    const reused = !!pw && (owners.get(pw)?.size ?? 0) > 1;
    const strength = scorePassword(pw, reused);
    const acc = toAccount(it, new Map());
    const ageDays = Math.floor((Date.now() - Date.parse(acc.lastChanged)) / 86_400_000);
    const r = accountRisk({ strength, reused, twofaEnabled: acc.twofaEnabled, ageDays, policyDays: policyDays(acc.policy) });
    risk.set(it.id, { ...r, strength: strength.label });
  }
  const s = states.get(userId) ?? { lastActivity: Date.now(), risk: new Map(), computedAt: 0 };
  states.set(userId, { ...s, risk, computedAt: Date.now() });
  owners.clear();
}

// Lock one admin's vault in bw serve and here (idle timer, Lock button, sign-out).
export async function lockVault(userId: string, why: "button" | "idle" | "signout") {
  forget(userId);
  try { await (await Bw.forUser(userId)).lock(); } catch { /* offline: nothing is unlocked anyway */ }
  await prisma.vaultActivity.create({ data: { userId, action: "lock", note: why } }).catch(() => undefined);
}
