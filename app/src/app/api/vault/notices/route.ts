import { json, vaultUser } from "@/lib/vault/guard";
import { exportDue } from "@/lib/vault/export";

// GET /api/vault/notices -> for the Dashboard info bar: whether this month's locked export (Vault page > Monthly
// export) is still to do. Works while the vault is locked.
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  return json({ exportDue: await exportDue() });
}
