import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { checkViewPassword } from "@/lib/vault/secrets";
import { listVaultItems } from "@/lib/vaultActions";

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

// POST /api/vault/export { viewPassword, backup? } -> the archive with server-encrypted secrets, or with backup: true the
// decrypted items for the browser to encrypt with the backup passphrase (.enc.json). Format-2 entries come as their
// sealed value (`sealed`) either way; the browser opens them for a backup (ADR 0014).
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const check = await checkViewPassword(auth.userId, body.viewPassword, null);
  if (!check.ok) return json({ error: check.error }, check.status);

  if (body.backup === true) {
    const listed = await listVaultItems();
    if (!listed.success) return json({ error: listed.error }, 500);
    await logVault(auth.userId, null, "backup-export");
    return json({ items: listed.items ?? [] });
  }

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
      format: i.format,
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
