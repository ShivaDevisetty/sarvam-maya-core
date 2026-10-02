import { prisma } from "@/lib/prisma";
import { json, vaultUser } from "@/lib/vault/guard";

// GET /api/vault/notices -> forced check-ins from the last 24 hours, for the Dashboard info bar. Works while the
// vault is locked (the account name was saved in the log note at the time).
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const since = new Date(Date.now() - 86_400_000);
  const rows = await prisma.vaultActivity.findMany({ where: { action: "force-checkin", createdAt: { gte: since } }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 });
  return json({ notices: rows.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), by: r.user.name, byMe: r.userId === auth.userId, note: r.note })) });
}
