import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/fieldCrypto";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { isPinProof, MAX_PIN_TRIES, triesLeft } from "@/lib/vault/pin";
import { masterBlocked } from "@/lib/vault/secrets";

// POST /api/vault/pin/unlock { deviceId, proof } -> { share } (ADR 0025). Each try is counted before the PIN is checked,
// so guesses sent all at once still get at most MAX_PIN_TRIES; the last wrong one deletes the device's PIN (410), and
// then only the master password, the recovery key or a passkey opens the vault. The share alone opens nothing: the
// browser still needs this device's sealed secret, and the vault itself opens through POST /api/vault/unlock.
const gone = (error: string) => json({ error, gone: true }, 410);

export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = (await request.json().catch(() => null)) as { deviceId?: unknown; proof?: unknown } | null;
  if (typeof body?.deviceId !== "string" || !body.deviceId || !isPinProof(body.proof)) return json({ error: "Expected { deviceId, proof }" }, 400);
  const blocked = await masterBlocked(auth.userId);
  if (blocked) return json({ error: `The vault is locked for ${blocked} minute${blocked === 1 ? "" : "s"} after wrong master passwords.` }, 429);

  const counted = await prisma.vaultPinDevice.updateMany({ where: { id: body.deviceId, userId: auth.userId }, data: { failures: { increment: 1 } } });
  if (!counted.count) return gone("This device's PIN was removed. Open the vault with your master password, then set a new PIN.");
  const device = await prisma.vaultPinDevice.findFirst({ where: { id: body.deviceId, userId: auth.userId }, select: { id: true, verifier: true, shareEnc: true, failures: true } });
  if (!device || device.failures > MAX_PIN_TRIES) {
    await prisma.vaultPinDevice.deleteMany({ where: { id: body.deviceId, userId: auth.userId } });
    return gone("Too many wrong PINs, so this device's PIN was removed. Open the vault with your master password.");
  }

  if (await bcrypt.compare(body.proof as string, device.verifier)) {
    await prisma.vaultPinDevice.updateMany({ where: { id: device.id, userId: auth.userId }, data: { failures: 0, lastUsedAt: new Date() } });
    await logVault(auth.userId, null, "pin.unlock");
    return json({ share: decryptField(device.shareEnc) });
  }

  const left = triesLeft(device.failures);
  if (!left) {
    await prisma.vaultPinDevice.deleteMany({ where: { id: device.id, userId: auth.userId } });
    await logVault(auth.userId, null, "pin.removed");
    return gone("Too many wrong PINs, so this device's PIN was removed. Open the vault with your master password.");
  }
  await logVault(auth.userId, null, "pin.wrong", null, `${left} ${left === 1 ? "try" : "tries"} left`);
  return json({ error: `Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.`, left }, 403);
}
