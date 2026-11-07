import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { isAuth } from "@/lib/vault/keyRecord";
import { masterBlocked, recordMasterResult } from "@/lib/vault/secrets";
import { touch } from "@/lib/vault/session";

// POST /api/vault/unlock { auth } -> opens the vault for this admin (ADR 0014). auth is the unlock proof the browser
// derives from the master password (lib/vault/crypto.ts); the password itself never comes here.
// Until the browser key is set up, an existing master password ({ masterPassword }) opens the vault once more so it can
// be set up (POST /api/vault/key). With no master password at all, setting one up is the only way in.
export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;

  const minutes = await masterBlocked(auth.userId);
  if (minutes) {
    return json({ error: `Too many wrong master passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }, 429);
  }

  const body = await request.json().catch(() => null);
  const [key, secret] = await Promise.all([
    prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }),
    prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { masterPwHash: true } }),
  ]);
  if (!secret?.masterPwHash) return json({ error: "Set a master password first.", setup: true }, 409);

  let given: string;
  if (key) {
    if (!isAuth(body?.auth)) return json({ error: "This vault now unlocks in the browser. Reload the page.", reload: true }, 400);
    given = body.auth;
  } else {
    given = typeof body?.masterPassword === "string" ? body.masterPassword : "";
    if (!given) return json({ error: "Enter your master password" }, 400);
  }

  const ok = await bcrypt.compare(given, secret.masterPwHash);
  await recordMasterResult(auth.userId, ok);
  if (!ok) return json({ error: "Wrong master password." }, 403);

  await touch(auth.userId);
  await logVault(auth.userId, null, "unlock");
  return json({ ok: true, setUp: !!key });
}
