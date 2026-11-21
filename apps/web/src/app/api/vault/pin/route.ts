import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/fieldCrypto";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { devicesToDrop, isPinProof, pinLabel } from "@/lib/vault/pin";

// The vault PIN on this device (ADR 0025).
// POST { proof, label } (vault open) -> { deviceId, share }: a new device PIN (the least recently used goes past the limit). The share is returned once, here, to seal
//   this device's secret; afterwards it leaves the server only for the right PIN (POST /api/vault/pin/unlock).
// DELETE { deviceId } -> removes one device's PIN (this account's only); a signed-in admin, open vault or not.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = (await request.json().catch(() => null)) as { proof?: unknown; label?: unknown } | null;
  if (!isPinProof(body?.proof)) return json({ error: "Expected { proof, label }" }, 400);
  // At most MAX_PIN_DEVICES (lib/vault/pin.ts): the least recently used goes first. A row left by a browser whose storage was cleared (or
  // an answer lost on the way) can't open anything without that browser's half, so it's safe to drop.
  const devices = await prisma.vaultPinDevice.findMany({ where: { userId: auth.userId }, select: { id: true, lastUsedAt: true, createdAt: true } });
  const drop = devicesToDrop(devices);
  if (drop.length) await prisma.vaultPinDevice.deleteMany({ where: { userId: auth.userId, id: { in: drop } } });
  const share = randomBytes(32).toString("base64");
  const device = await prisma.vaultPinDevice.create({
    data: { userId: auth.userId, label: pinLabel(body?.label), verifier: await bcrypt.hash(body!.proof as string, 12), shareEnc: encryptField(share) },
    select: { id: true },
  });
  await logVault(auth.userId, null, "pin.set");
  return json({ deviceId: device.id, share });
}

export async function DELETE(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = (await request.json().catch(() => null)) as { deviceId?: unknown } | null;
  if (typeof body?.deviceId !== "string" || !body.deviceId) return json({ error: "Expected { deviceId }" }, 400);
  const { count } = await prisma.vaultPinDevice.deleteMany({ where: { id: body.deviceId, userId: auth.userId } });
  if (count) await logVault(auth.userId, null, "pin.removed");
  return json({ ok: true });
}
