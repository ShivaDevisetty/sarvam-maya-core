import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LOGIN_WINDOW_MS, tooManyAttempts } from "@/lib/admins";

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Every Data & Storage route: the signed-in admin.
export async function storageUser(): Promise<{ userId: string; error?: undefined } | { error: NextResponse; userId?: undefined }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdmin(user.role)) return { error: json({ error: "Unauthorized" }, 401) };
  return { userId: user.id };
}

// The signed-in admin's own password where a wrong one could be guessed again and again (setting or deleting a member).
// Wrong tries are counted in loginAttempt under a key of their own ("CONFIRM:<account id>"), apart from the sign-in
// lock: someone who knows the email can't block these dialogs, and mistakes here don't lock signing in. Five in 15
// minutes lock the dialogs.
export async function ownPasswordCheck(userId: string, password: unknown): Promise<"ok" | "wrong" | "locked"> {
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!account) return "wrong";
  const key = `CONFIRM:${userId}`; // capitals: sign-in counts typed emails lower-cased in the same table
  const failures = await prisma.loginAttempt.count({ where: { email: key, createdAt: { gte: new Date(Date.now() - LOGIN_WINDOW_MS) } } });
  if (tooManyAttempts(failures, 0)) return "locked";
  if (typeof password === "string" && password && (await bcrypt.compare(password, account.passwordHash))) {
    await prisma.loginAttempt.deleteMany({ where: { email: key } });
    return "ok";
  }
  await prisma.loginAttempt.create({ data: { email: key } });
  return "wrong";
}

// Password re-entry for restore, Vault export and deleting a member: the signed-in admin's own password.
export async function passwordMatches(userId: string, password: unknown) {
  if (typeof password !== "string" || !password) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return !!user && (await bcrypt.compare(password, user.passwordHash));
}

// JSON BigInt values (backup sizes) as numbers.
export const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? Number(v) : v)));
