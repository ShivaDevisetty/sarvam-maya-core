import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { masterBlocked, recordMasterResult } from "@/lib/vault/secrets";
import { touch } from "@/lib/vault/session";

// POST /api/vault/unlock { masterPassword } -> unlocks the vault for this admin.
export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;

  const minutes = await masterBlocked(auth.userId);
  if (minutes) {
    return json({ error: `Too many wrong master passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }, 429);
  }

  const body = await request.json().catch(() => null);
  const masterPassword = typeof body?.masterPassword === "string" ? body.masterPassword : "";
  if (!masterPassword) return json({ error: "Enter your master password" }, 400);

  // Check or initialize master password hash
  let secret = await prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId } });
  if (!secret) {
    secret = await prisma.vaultViewSecret.create({ data: { userId: auth.userId } });
  }

  let ok = false;
  if (secret.masterPwHash) {
    ok = await bcrypt.compare(masterPassword, secret.masterPwHash);
  } else {
    // If not set yet, check against admin login password or set it
    const user = await prisma.user.findUnique({ where: { id: auth.userId } });
    if (user?.passwordHash && (await bcrypt.compare(masterPassword, user.passwordHash))) {
      ok = true;
      await prisma.vaultViewSecret.update({
        where: { userId: auth.userId },
        data: { masterPwHash: user.passwordHash },
      });
    } else {
      // First unlock sets the master password
      ok = true;
      const hashed = await bcrypt.hash(masterPassword, 10);
      await prisma.vaultViewSecret.update({
        where: { userId: auth.userId },
        data: { masterPwHash: hashed },
      });
    }
  }

  await recordMasterResult(auth.userId, ok);
  if (!ok) return json({ error: "Wrong master password." }, 403);

  await touch(auth.userId);
  await logVault(auth.userId, null, "unlock");
  return json({ ok: true });
}
