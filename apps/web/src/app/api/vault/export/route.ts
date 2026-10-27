import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { checkViewPassword } from "@/lib/vault/secrets";

// GET /api/vault/export -> export status
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  return json({
    due: false,
    last: null,
    mailConfigured: false,
    email: null,
    backendId: null,
    backends: [],
  });
}

// POST /api/vault/export { viewPassword } -> exports encrypted vault backup
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const check = await checkViewPassword(auth.userId, body.viewPassword, null);
  if (!check.ok) return json({ error: check.error }, check.status);

  const items = await prisma.vaultItem.findMany({
    where: { userId: auth.ownerId },
    orderBy: { createdAt: "desc" },
  });

  await logVault(auth.userId, null, "monthly-export");

  const exportData = JSON.stringify({
    exportedAt: new Date().toISOString(),
    version: "1.0",
    items: items.map((i) => ({
      id: i.id,
      category: i.category,
      title: i.title,
      username: i.username,
      ciphertext: i.ciphertext,
      iv: i.iv,
      authTag: i.authTag,
      favorite: i.favorite,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    })),
  }, null, 2);

  const filename = `vault-export-${new Date().toISOString().slice(0, 10)}.json`;

  return new Response(exportData, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
