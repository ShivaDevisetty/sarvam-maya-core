import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Bw, VaultLocked, VaultOffline } from "./bw";
import { anyoneUnlocked, isIdle, isOpenFor, lockVault, touch } from "./session";
import { OTHER_REASON, REASONS } from "./model";
import { checkViewPassword } from "./secrets";

type Ok = { userId: string; bw: Bw; error?: undefined };
type Err = { error: NextResponse; userId?: undefined; bw?: undefined };

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Every vault route: a signed-in admin (Administrator or Admin_Backup), and unless `unlocked` is false, a vault
// this admin unlocked with the master password that hasn't sat idle for 10 minutes. A vault found unlocked with no
// record here (the dashboard restarted) or idle is locked rather than trusted.
export async function vaultUser({ unlocked = true } = {}): Promise<Ok | Err> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) return { error: json({ error: "Unauthorized" }, 401) };
  const bw = Bw.shared();
  if (!unlocked) return { userId: user.id, bw };
  let status;
  try { status = (await bw.status()).status; } catch (e) { return { error: json({ error: e instanceof VaultOffline ? "Vaultwarden offline" : "Vault error", offline: true }, 503) }; }
  if (status !== "unlocked") return { error: json({ error: "Vault is locked", locked: true }, 423) };
  if (isIdle() || !anyoneUnlocked()) {
    await lockVault(user.id, "idle");
    return { error: json({ error: "Vault locked after 10 minutes without use", locked: true }, 423) };
  }
  if (!isOpenFor(user.id)) return { error: json({ error: "Vault is locked", locked: true }, 423) }; // the other admin unlocked it
  touch(user.id);
  return { userId: user.id, bw };
}

// Turns bw serve errors into responses (offline -> 503, locked -> 423).
export function vaultError(e: unknown) {
  if (e instanceof VaultOffline) return json({ error: "Vaultwarden offline", offline: true }, 503);
  if (e instanceof VaultLocked) return json({ error: "Vault is locked", locked: true }, 423);
  return json({ error: e instanceof Error ? e.message : "Vault error" }, 500);
}

// The reason dialog: a listed reason, and a note when it is "Other".
export function readReason(body: { reason?: unknown; note?: unknown }): { reason: string; note: string | null } | string {
  const reason = typeof body.reason === "string" ? body.reason : "";
  if (!(REASONS as readonly string[]).includes(reason)) return "Choose a reason";
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;
  if (reason === OTHER_REASON && !note) return "Add a note explaining the reason";
  return { reason, note };
}

export async function logVault(userId: string, itemId: string | null, action: string, reason?: string | null, note?: string | null) {
  await prisma.vaultActivity.create({ data: { userId, itemId, action, reason: reason ?? null, note: note ?? null } });
}

// Is the item checked out by the other admin? (Show, Copy, Change and file open are blocked for them.)
export async function checkedOutByOther(itemId: string, userId: string) {
  const c = await prisma.vaultCheckout.findUnique({ where: { itemId }, include: { user: { select: { name: true } } } });
  return c && c.userId !== userId ? c.user.name : null;
}

// Before any secret leaves bw serve (Show, Copy, Change, old version, file open): a reason, the item not checked out
// by the other admin, then the view password. In that order, so a bad reason never costs a view-password try.
export async function secretGate(userId: string, itemId: string, body: Record<string, unknown>): Promise<{ reason: string; note: string | null } | NextResponse> {
  const r = readReason(body);
  if (typeof r === "string") return json({ error: r }, 400);
  const other = await checkedOutByOther(itemId, userId);
  if (other) return json({ error: `Checked out by ${other}. Ask them to check it in.` }, 409);
  const check = await checkViewPassword(userId, body.viewPassword, itemId);
  if (!check.ok) return json({ error: check.error }, check.status);
  return r;
}
