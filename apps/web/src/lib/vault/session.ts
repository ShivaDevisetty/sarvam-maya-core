import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

// The vault's unlocked state: a signed httpOnly cookie that each use renews for 10 more minutes. Serverless functions
// share no memory, so the state can't live in the process.
export const IDLE_LOCK_MS = 10 * 60 * 1000;

const COOKIE = "vault_unlocked";
const options = () => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NEXTAUTH_URL?.startsWith("https://") ?? false,
  path: "/api/vault",
});
const sign = (userId: string, expires: string) =>
  createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "").update(`vault:${userId}:${expires}`).digest("base64url");

export async function touch(userId: string) {
  const expires = String(Date.now() + IDLE_LOCK_MS);
  (await cookies()).set(COOKIE, `${expires}.${sign(userId, expires)}`, { ...options(), maxAge: IDLE_LOCK_MS / 1000 });
}

export async function isOpenFor(userId: string) {
  const [expires, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(userId, expires));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function lockVault(userId: string, why: "button" | "idle") {
  (await cookies()).set(COOKIE, "", { ...options(), maxAge: 0 });
  await prisma.vaultActivity.create({ data: { userId, action: "lock", note: why } }).catch(() => undefined);
}
