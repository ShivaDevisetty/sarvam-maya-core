import { prisma } from "@/lib/prisma";
import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/checkin { force?: true } -> release a check-out. Forcing the other admin's check-in
// is logged and shown on the Dashboard info bar for a day.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  try {
    const c = await prisma.vaultCheckout.findUnique({ where: { itemId: id }, include: { user: { select: { name: true } } } });
    if (!c) return json({ error: "Not checked out" }, 409);
    if (c.userId !== auth.userId && body.force !== true) return json({ error: `Checked out by ${c.user.name}`, other: c.user.name }, 409);
    const item = await auth.bw.item(id);
    await prisma.vaultCheckout.delete({ where: { itemId: id } });
    if (c.userId === auth.userId) await logVault(auth.userId, id, "checkin");
    else await logVault(auth.userId, id, "force-checkin", null, `${item.name}, checked out by ${c.user.name}`);
    return json({ ok: true });
  } catch (e) {
    return vaultError(e);
  }
}
