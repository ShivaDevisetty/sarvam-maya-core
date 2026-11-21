import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { isAuth, readKeyRecord } from "@/lib/vault/keyRecord";
import { masterBlocked, recordMasterResult } from "@/lib/vault/secrets";
import { isOpenFor, touch } from "@/lib/vault/session";

// The browser-held vault key (ADR 0014, lib/vault/crypto.ts). The server stores only sealed values and bcrypt of the
// unlock proof; it never receives the master password, the recovery key or the vault key.
//   GET  -> { setUp: false, legacy } or { setUp: true, record }   (legacy: an old master password still unlocks)
//   POST { record, auth }              -> first setup. With a legacy master password, only while the vault is open.
//   PUT  { auth, newAuth, part }       -> a new master password (also after recovery: the recovery key yields auth).

export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const key = await prisma.vaultKey.findUnique({ where: { userId: auth.userId } });
  if (!key) {
    const secret = await prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { masterPwHash: true } });
    return json({ setUp: false, legacy: !!secret?.masterPwHash });
  }
  const { salt, iterations, wrappedKey, wrappedKeyIv, recoveryKey, recoveryKeyIv, authSealed, authIv } = key;
  return json({ setUp: true, record: { salt, iterations, wrappedKey, wrappedKeyIv, recoveryKey, recoveryKeyIv, authSealed, authIv } });
}

export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const record = readKeyRecord(body?.record ?? {}, true);
  if (typeof record === "string") return json({ error: record }, 400);
  if (!isAuth(body?.auth)) return json({ error: "Bad unlock proof" }, 400);

  if (await prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } })) {
    return json({ error: "The vault already has a master password. Change it instead." }, 409);
  }
  // Someone with only the admin's sign-in mustn't replace an existing master password: open the vault with it first.
  const secret = await prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { masterPwHash: true } });
  if (secret?.masterPwHash && !(await isOpenFor(auth.userId))) return json({ error: "Open the vault with your current master password first.", locked: true }, 423);

  const masterPwHash = await bcrypt.hash(body.auth, 12);
  await prisma.$transaction([
    prisma.vaultKey.create({ data: { userId: auth.userId, ...record } }),
    prisma.vaultViewSecret.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, masterPwHash },
      update: { masterPwHash, masterFailedAttempts: 0, masterLockedUntil: null },
    }),
  ]);
  await touch(auth.userId);
  await logVault(auth.userId, null, "key-setup");
  return json({ ok: true }, 201);
}

export async function PUT(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const minutes = await masterBlocked(auth.userId);
  if (minutes) return json({ error: `Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }, 429);

  const body = await request.json().catch(() => ({}));
  const part = readKeyRecord(body?.part ?? {}, false);
  if (typeof part === "string") return json({ error: part }, 400);
  if (!isAuth(body?.auth) || !isAuth(body?.newAuth)) return json({ error: "Bad unlock proof" }, 400);

  const [key, secret] = await Promise.all([
    prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }),
    prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { masterPwHash: true } }),
  ]);
  if (!key || !secret?.masterPwHash) return json({ error: "Set a master password first." }, 409);
  const ok = await bcrypt.compare(body.auth, secret.masterPwHash);
  await recordMasterResult(auth.userId, ok);
  if (!ok) return json({ error: "Wrong master password or recovery key." }, 403);

  const masterPwHash = await bcrypt.hash(body.newAuth, 12);
  await prisma.$transaction([
    prisma.vaultKey.update({ where: { userId: auth.userId }, data: part }),
    prisma.vaultViewSecret.update({ where: { userId: auth.userId }, data: { masterPwHash } }),
    prisma.vaultPinDevice.deleteMany({ where: { userId: auth.userId } }), // each held the old unlock proof
  ]);
  await touch(auth.userId);
  await logVault(auth.userId, null, "master-change", null, body?.via === "recovery" ? "with the recovery key" : null);
  return json({ ok: true });
}
