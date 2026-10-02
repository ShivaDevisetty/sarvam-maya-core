import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Every Data & Storage route: a signed-in admin (Administrator or Admin_Backup). Both have full access.
export async function storageUser(): Promise<{ userId: string; error?: undefined } | { error: NextResponse; userId?: undefined }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdmin(user.role)) return { error: json({ error: "Unauthorized" }, 401) };
  return { userId: user.id };
}

// Password re-entry for restore, Vault export and resetting the other admin: the signed-in admin's own password.
export async function passwordMatches(userId: string, password: unknown) {
  if (typeof password !== "string" || !password) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return !!user && (await bcrypt.compare(password, user.passwordHash));
}

// JSON BigInt values (backup sizes) as numbers.
export const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? Number(v) : v)));
