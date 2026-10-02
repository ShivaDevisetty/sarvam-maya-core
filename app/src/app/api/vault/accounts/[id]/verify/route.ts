import { prisma } from "@/lib/prisma";
import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/verify -> "I checked the stored password still works" (Last Verified).
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    await auth.bw.item(id);
    const now = new Date();
    await prisma.vaultMeta.upsert({ where: { itemId: id }, create: { itemId: id, verifiedAt: now, verifiedBy: auth.userId }, update: { verifiedAt: now, verifiedBy: auth.userId } });
    await logVault(auth.userId, id, "verify");
    return json({ ok: true, at: now.toISOString() });
  } catch (e) {
    return vaultError(e);
  }
}
