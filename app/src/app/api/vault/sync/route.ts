import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";
import { computeRisk } from "@/lib/vault/session";

// POST /api/vault/sync -> bw sync, then refresh the risk results.
export async function POST() {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  try {
    await auth.bw.sync();
    computeRisk(auth.userId, await auth.bw.items());
    await logVault(auth.userId, null, "sync");
    return json({ ok: true, lastSync: (await auth.bw.status()).lastSync });
  } catch (e) {
    return vaultError(e);
  }
}
