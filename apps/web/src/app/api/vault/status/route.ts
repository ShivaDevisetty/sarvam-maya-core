import { prisma } from "@/lib/prisma";
import { json, vaultUser } from "@/lib/vault/guard";
import { hasViewPassword, masterBlocked } from "@/lib/vault/secrets";
import { isOpenFor } from "@/lib/vault/session";

// GET /api/vault/status -> { connected, status: locked|unlocked, lastSync, viewPasswordSet, blockedMinutes, webVault }
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;

  const viewPasswordSet = await hasViewPassword(auth.userId);
  const blockedMinutes = await masterBlocked(auth.userId);
  const unlocked = await isOpenFor(auth.userId);
  const keySetUp = !!(await prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }));

  return json({
    connected: true,
    status: unlocked ? "unlocked" : "locked",
    lastSync: new Date().toISOString(),
    viewPasswordSet,
    blockedMinutes,
    keySetUp,
    webVault: "",
  });
}
