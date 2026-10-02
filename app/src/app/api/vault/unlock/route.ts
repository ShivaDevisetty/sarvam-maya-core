import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";
import { masterBlocked, recordMasterResult } from "@/lib/vault/secrets";
import { computeRisk, touch } from "@/lib/vault/session";

// POST /api/vault/unlock { masterPassword } -> bw unlock for this admin. The master password goes straight to
// bw serve and is never stored or logged; only the session (inside bw serve) remains.
export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const minutes = await masterBlocked(auth.userId);
  if (minutes) return json({ error: `Too many wrong master passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }, 429);
  const body = await request.json().catch(() => null);
  const masterPassword = typeof body?.masterPassword === "string" ? body.masterPassword : "";
  if (!masterPassword) return json({ error: "Enter your Vaultwarden master password" }, 400);
  try {
    const ok = await auth.bw.unlock(masterPassword);
    await recordMasterResult(auth.userId, ok);
    if (!ok) return json({ error: "Wrong master password." }, 403);
    touch(auth.userId);
    await auth.bw.sync().catch(() => undefined);
    computeRisk(auth.userId, await auth.bw.items());
    await logVault(auth.userId, null, "unlock");
    return json({ ok: true });
  } catch (e) {
    return vaultError(e);
  }
}
