import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Contacts, under the FAMILY module permission. Shared by /api/contacts and /api/contacts/vcf.
export async function getContactsUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const userId = (session.user as any).id as string;
  if (!(isAdmin((session.user as any).role))) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId) };
}

export const logContacts = (userId: string, action: string, entityId: string, summary: string) => prisma.activityLog.create({ data: { userId, module: "FAMILY", action, entityId, summary } });
