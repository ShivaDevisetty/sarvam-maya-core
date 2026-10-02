import { prisma } from "@/lib/prisma";
import { Bw, type BwItem } from "./bw";
import { accountRisk, policyDays, scorePassword, type RiskLevel } from "./risk";
import { toAccount } from "./model";

// The vault's state, kept in this server's memory only. There is one bw serve (Administrator's Vaultwarden
// account), shared by both dashboard admins; each of them must enter the master password before the vault opens
// for them (`users`). It locks for everyone after 10 minutes without use. Risk results are computed while it is
// unlocked; passwords pass through computeRisk() and are dropped, only levels and reasons are kept.
export const IDLE_LOCK_MS = 10 * 60 * 1000;
type Risk = { level: RiskLevel; reasons: string[]; strength: string };
type State = { users: Set<string>; lastActivity: number; risk: Map<string, Risk> };
const g = globalThis as { __vaultShared?: State | null };

const state = () => g.__vaultShared ?? null;
export function touch(userId: string) {
  const s = (g.__vaultShared ??= { users: new Set(), lastActivity: Date.now(), risk: new Map() });
  s.users.add(userId);
  s.lastActivity = Date.now();
}
export const isIdle = () => { const s = state(); return !s || Date.now() - s.lastActivity > IDLE_LOCK_MS; };
// Unlocked for this admin: they entered the master password, and the vault hasn't sat idle.
export const isOpenFor = (userId: string) => !isIdle() && !!state()?.users.has(userId);
export const anyoneUnlocked = () => !!state()?.users.size;
export const riskFor = (itemId: string) => state()?.risk.get(itemId) ?? null;

// Scores every item (current password + history count against every other item's passwords) and keeps the
// results. Called after unlock, sync and any change.
export function computeRisk(items: BwItem[]) {
  const s = state();
  if (!s) return;
  const owners = new Map<string, Set<string>>(); // password -> item ids using it (now or in history)
  for (const it of items) for (const pw of [it.login?.password, ...(it.passwordHistory ?? []).map((h) => h.password)]) {
    if (!pw) continue;
    if (!owners.has(pw)) owners.set(pw, new Set());
    owners.get(pw)!.add(it.id);
  }
  const risk = new Map<string, Risk>();
  for (const it of items) {
    const pw = it.login?.password ?? "";
    const reused = !!pw && (owners.get(pw)?.size ?? 0) > 1;
    const strength = scorePassword(pw, reused);
    const acc = toAccount(it, new Map());
    const ageDays = Math.floor((Date.now() - Date.parse(acc.lastChanged)) / 86_400_000);
    const r = accountRisk({ strength, reused, twofaEnabled: acc.twofaEnabled, ageDays, policyDays: policyDays(acc.policy) });
    risk.set(it.id, { ...r, strength: strength.label });
  }
  s.risk = risk;
  owners.clear();
}

// Lock button / idle: bw lock for everyone. Sign-out: only that admin; the vault locks when nobody has it open.
export async function lockVault(userId: string | null, why: "button" | "idle" | "signout") {
  const s = state();
  if (why === "signout" && s) {
    s.users.delete(userId ?? "");
    if (s.users.size) return;
  }
  g.__vaultShared = null;
  try { await Bw.shared().lock(); } catch { /* offline: nothing is unlocked anyway */ }
  if (userId) await prisma.vaultActivity.create({ data: { userId, action: "lock", note: why } }).catch(() => undefined);
}
