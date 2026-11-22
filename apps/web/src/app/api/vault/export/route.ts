import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { checkViewPassword } from "@/lib/vault/secrets";
import { listVaultItems } from "@/lib/vaultActions";
import { exportDue } from "@/lib/vault/export";
import { EXPORT_SNOOZE_ACTION } from "@/lib/vault/exportReminder";

// GET /api/vault/export -> export status. `due`: this account has made no export (and chose no "Not this month")
// this month, in the reminder time zone (lib/vault/exportReminder.ts).
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  return json({
    due: await exportDue(auth.userId),
    last: null,
    mailConfigured: false,
    email: null,
    backendId: null,
    backends: [],
  });
}

// POST /api/vault/export { snooze: true } -> hides this month's reminder ("Not this month"); nothing is exported.
// POST /api/vault/export { viewPassword, backup? } -> the archive with server-encrypted secrets, or with backup: true the
// decrypted items for the browser to encrypt with the backup passphrase (.enc.json). Format-2 entries come as their
// sealed value (`sealed`) either way; the browser opens them for a backup (ADR 0014).
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  if (body.snooze === true) {
    await logVault(auth.userId, null, EXPORT_SNOOZE_ACTION);
    return json({ ok: true, due: false });
  }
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
