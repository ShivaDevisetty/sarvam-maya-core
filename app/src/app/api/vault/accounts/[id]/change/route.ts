import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, logVault, secretGate, vaultError, vaultUser } from "@/lib/vault/guard";
import { scorePassword } from "@/lib/vault/risk";
import { computeRisk } from "@/lib/vault/session";

// POST /api/vault/accounts/:id/change { reason, note?, viewPassword, password } -> new password in Vaultwarden (the
// old one moves to its password history). High-risk passwords (weak or used before) are refused.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  if (!password) return json({ error: "Enter the new password" }, 400);
  try {
    const items = await auth.bw.items();
    const item = items.find((i) => i.id === id);
    if (!item?.login) return json({ error: "Account not found" }, 404);
    if (password === item.login.password) return json({ error: "That is the current password" }, 400);
    const reused = items.some((o) => (o.id !== id && o.login?.password === password) || (o.passwordHistory ?? []).some((h) => h.password === password));
    const s = scorePassword(password, reused);
    if (s.risk === "High") return json({ error: reused ? "This password was used before (here or on another account)." : "This password is too weak (high risk).", tips: s.tips }, 400);
    const gate = await secretGate(auth.userId, id, body);
    if (gate instanceof NextResponse) return gate;
    await auth.bw.editItem(id, { ...item, login: { ...item.login, password } });
    const now = new Date();
    await prisma.vaultMeta.upsert({ where: { itemId: id }, create: { itemId: id, lastChangedBy: auth.userId, lastChangedAt: now }, update: { lastChangedBy: auth.userId, lastChangedAt: now } });
    await logVault(auth.userId, id, "change", gate.reason, gate.note);
    computeRisk(auth.userId, await auth.bw.items());
    return json({ ok: true, strength: s.label });
  } catch (e) {
    return vaultError(e);
  }
}
