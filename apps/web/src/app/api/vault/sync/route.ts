import { json, logVault, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/sync -> logs sync action.
export async function POST() {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  await logVault(auth.userId, null, "sync");
  return json({ ok: true, lastSync: new Date().toISOString() });
}
