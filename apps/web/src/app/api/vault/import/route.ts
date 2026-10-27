import { json, vaultUser } from "@/lib/vault/guard";
import { importVaultItems } from "@/lib/vaultActions";

// POST /api/vault/import -> restores decrypted items into native Prisma Vault.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items : [];
  const strategy = body.strategy === "overwrite" ? "overwrite" : "merge";

  if (items.length === 0) {
    return json({ error: "No items provided for import" }, 400);
  }

  const result = await importVaultItems({ items, strategy });
  if (!result.success) {
    return json({ error: result.error || "Import failed" }, 500);
  }

  return json(result);
}

