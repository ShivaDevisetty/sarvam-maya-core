import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";

// Notes API helpers: who is asking, and tag clean-up.
export const TRASH_DAYS = 30; // Recently Deleted keeps a note this long

export async function noteUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!isAdmin((session.user as any).role)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf((session.user as any).id) }; // shared data: see dataOwnerOf
}

// Tags: trimmed, lower-case, no leading "#", unique, at most 20 of up to 30 characters.
export function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const v of value) {
    if (typeof v !== "string") continue;
    const t = v.trim().replace(/^#+/, "").toLowerCase().slice(0, 30);
    if (t && !out.includes(t)) out.push(t);
  }
  return out.slice(0, 20);
}
