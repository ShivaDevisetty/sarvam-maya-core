import { prisma } from "@/lib/prisma";
import { json, logVault, readReason, vaultError, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/checkout { reason, note? } -> exclusive use in the dashboard: the other admin can't
// show, copy, change, edit or open its file until it is checked in (or they force a check-in). Vaultwarden's own
// apps aren't blocked (see VAULT.md).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const r = readReason(await request.json().catch(() => ({})));
  if (typeof r === "string") return json({ error: r }, 400);
  try {
    await auth.bw.item(id);
    const existing = await prisma.vaultCheckout.findUnique({ where: { itemId: id }, include: { user: { select: { name: true } } } });
    if (existing) return json({ error: existing.userId === auth.userId ? "You already have it checked out" : `Already checked out by ${existing.user.name}` }, 409);
    await prisma.vaultCheckout.create({ data: { itemId: id, userId: auth.userId } });
    await logVault(auth.userId, id, "checkout", r.reason, r.note);
    return json({ ok: true });
  } catch (e) {
    return vaultError(e);
  }
}
