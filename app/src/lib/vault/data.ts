import { prisma } from "@/lib/prisma";
import type { Bw, BwItem } from "./bw";
import { POLICIES, toAccount, TWOFA_TYPES, TYPES, type Account } from "./model";
import { riskFor } from "./session";
import { scorePassword } from "./risk";

export const ORG_NAME = "Pi-Dashboard";

export async function orgContext(bw: Bw) {
  const org = (await bw.organizations()).find((o) => o.name === ORG_NAME);
  const collections = org ? await bw.collections(org.id) : [];
  return { orgId: org?.id ?? null, collections, names: new Map(collections.map((c) => [c.id, c.name])) };
}

export type Row = Account & {
  risk: { level: string; reasons: string[]; strength: string } | null;
  checkout: { by: string; byMe: boolean; at: string } | null;
  due: boolean;
};

const DAY = 86_400_000;

export async function rows(userId: string, items: BwItem[], names: Map<string, string>): Promise<Row[]> {
  const checkouts = await prisma.vaultCheckout.findMany({ where: { itemId: { in: items.map((i) => i.id) } }, include: { user: { select: { name: true } } } });
  return items.filter((i) => i.type === 1 && !i.deletedDate).map((item) => {
    const acc = toAccount(item, names);
    const c = checkouts.find((x) => x.itemId === item.id);
    const policy = /^\d+$/.test(acc.policy) ? Number(acc.policy) : null;
    return { ...acc, risk: riskFor(userId, item.id), checkout: c ? { by: c.user.name, byMe: c.userId === userId, at: c.checkedOutAt.toISOString() } : null, due: policy !== null && Date.now() - Date.parse(acc.lastChanged) > policy * DAY };
  });
}

// Search: every word must match one of name, username, address, type, collection or description.
export function matches(row: Row, query: string) {
  const hay = [row.name, row.username, row.uri, row.type, row.collection, row.notes].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => hay.includes(word));
}

// Versions without passwords: "current" plus Vaultwarden's history (newest first). Each row's date is when that
// password was set; "modified by" comes from the dashboard's log when a change was made through it.
export async function versions(item: BwItem) {
  const history = [...(item.passwordHistory ?? [])].map((h, index) => ({ ...h, index })).sort((a, b) => b.lastUsedDate.localeCompare(a.lastUsedDate));
  const changes = await prisma.vaultActivity.findMany({ where: { itemId: item.id, action: { in: ["change", "create"] } }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } });
  const byAt = (iso: string) => changes.find((c) => Math.abs(c.createdAt.getTime() - Date.parse(iso)) < 2 * 60_000)?.user.name ?? null;
  // set time of the current password = when the newest old one was replaced; of history[i] = when history[i+1] was replaced
  const setTimes = [history[0]?.lastUsedDate ?? item.creationDate, ...history.map((_, i) => history[i + 1]?.lastUsedDate ?? item.creationDate)];
  return [
    { version: "current", label: "Current", setAt: setTimes[0], by: byAt(setTimes[0]) },
    ...history.map((h, i) => ({ version: String(h.index), label: `Version ${history.length - i}`, setAt: setTimes[i + 1], by: byAt(setTimes[i + 1]) })),
  ];
}

export type AccountInput = { collectionId: string; type: string; name: string; uri: string; username: string; password: string; twofaEnabled: boolean; twofaTypes: string[]; policy: string; notes: string };

// Validates an add/edit form. `others` = every other item, to catch a reused password. High-risk passwords are refused.
export function readAccount(body: Record<string, unknown>, collections: Set<string>, others: BwItem[], requirePassword: boolean): AccountInput | string {
  const str = (k: string, max: number) => (typeof body[k] === "string" ? (body[k] as string).trim().slice(0, max) : "");
  const v: AccountInput = {
    collectionId: str("collectionId", 64), type: str("type", 40), name: str("name", 120), uri: str("uri", 500), username: str("username", 200),
    password: typeof body.password === "string" ? body.password : "", twofaEnabled: body.twofaEnabled === true || body.twofaEnabled === "true",
    twofaTypes: (Array.isArray(body.twofaTypes) ? body.twofaTypes : String(body.twofaTypes ?? "").split(",")).map((t) => String(t).trim()).filter(Boolean),
    policy: str("policy", 10) || "180", notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : "",
  };
  if (!collections.has(v.collectionId)) return "Choose a collection";
  if (!(TYPES as readonly string[]).includes(v.type)) return "Choose a type";
  if (!v.name) return "Name is required";
  if (!v.username) return "Username is required";
  if (v.uri && !/^(https?:\/\/|[\w.-]+\.\w{2,})/i.test(v.uri)) return "Address must be a web address";
  if (v.uri && !/^[a-z]+:\/\//i.test(v.uri)) v.uri = `https://${v.uri}`;
  if (!(POLICIES as readonly string[]).includes(v.policy)) return "Choose how often to change it";
  if (v.twofaEnabled && (v.twofaTypes.length === 0 || !v.twofaTypes.every((t) => (TWOFA_TYPES as readonly string[]).includes(t)))) return "Pick at least one 2-step type";
  if (requirePassword || v.password) {
    if (!v.password) return "Password is required";
    const reused = others.some((o) => o.login?.password === v.password || (o.passwordHistory ?? []).some((h) => h.password === v.password));
    if (scorePassword(v.password, reused).risk === "High") return reused ? "This password is used on another account. Choose a different one." : "This password is too weak (high risk). Use a stronger one.";
  }
  return v;
}

export const BACKUP_TYPES = /\.(pdf|png|jpe?g|txt)$/i;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
