import { json, vaultUser } from "@/lib/vault/guard";
import { hasViewPassword, masterBlocked } from "@/lib/vault/secrets";
import { anyoneUnlocked, isIdle, isOpenFor, lockVault } from "@/lib/vault/session";

// GET /api/vault/status -> { connected, status: locked|unlocked|unauthenticated, lastSync, viewPasswordSet, blockedMinutes }
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const viewPasswordSet = await hasViewPassword(auth.userId);
  const blockedMinutes = await masterBlocked(auth.userId);
  try {
    const s = await auth.bw.status();
    let status = s.status;
    // Unlocked in bw serve but not here (dashboard restarted) or idle: lock it now. Unlocked by the other admin
    // only: still locked for this one until they enter the master password too.
    if (status === "unlocked" && (isIdle() || !anyoneUnlocked())) { await lockVault(auth.userId, "idle"); status = "locked"; }
    else if (status === "unlocked" && !isOpenFor(auth.userId)) status = "locked";
    return json({ connected: true, status, lastSync: s.lastSync, account: s.userEmail, viewPasswordSet, blockedMinutes, webVault: process.env.VW_DOMAIN || "https://localhost:8443" });
  } catch {
    return json({ connected: false, status: "offline", lastSync: null, viewPasswordSet, blockedMinutes, webVault: process.env.VW_DOMAIN || "https://localhost:8443" });
  }
}
