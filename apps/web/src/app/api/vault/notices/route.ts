import { json, vaultUser } from "@/lib/vault/guard";

// GET /api/vault/notices -> for the Dashboard info bar. Works while the vault is locked.
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  return json({ exportDue: false });
}
