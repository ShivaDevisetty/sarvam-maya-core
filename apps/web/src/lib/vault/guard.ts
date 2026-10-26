import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anyoneUnlocked, isIdle, isOpenFor, lockVault, touch } from "./session";
import { OTHER_REASON, REASONS } from "./model";
import { checkViewPassword } from "./secrets";

type Ok = { userId: string; ownerId: string; error?: undefined };
type Err = { error: NextResponse; userId?: undefined; ownerId?: undefined };

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Every vault route: signed-in admin, scoped to data owner, with idle lock tracking.
export async function vaultUser({ unlocked = true } = {}): Promise<Ok | Err> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) return { error: json({ error: "Unauthorized" }, 401) };
  const ownerId = await dataOwnerOf(user.id);
  if (!unlocked) return { userId: user.id, ownerId };

  if (isIdle() || !anyoneUnlocked()) {
    await lockVault(user.id, "idle");
    return { error: json({ error: "Vault locked after 10 minutes without use", locked: true }, 423) };
  }
  if (!isOpenFor(user.id)) return { error: json({ error: "Vault is locked", locked: true }, 423) };
  touch(user.id);
  return { userId: user.id, ownerId };
}

export function vaultError(e: unknown) {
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

// Before any secret is shown/copied/changed: check reason and view password.
export async function secretGate(userId: string, itemId: string, body: Record<string, unknown>): Promise<{ reason: string; note: string | null } | NextResponse> {
  const r = readReason(body);
  if (typeof r === "string") return json({ error: r }, 400);
  const check = await checkViewPassword(userId, body.viewPassword, itemId);
  if (!check.ok) return json({ error: check.error }, check.status);
  return r;
}
