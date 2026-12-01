import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { profilePatch } from "@/lib/accountProfile";
import { getDisplayPrefs, updateDisplayPrefs } from "@/lib/preferences";
import { prisma } from "@/lib/prisma";

// The signed-in account's own profile and preferences (ADR 0028), admin or member: always its own id, which comes from the
// session. What can change is lib/accountProfile.ts's list; /api/settings, with everything else, stays the admin's.
async function account() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAuthorizedUser(user.role) ? user.id : null;
}
const select = { name: true, email: true, nickname: true, role: true, country: true, timezone: true, currency: true, dateFormat: true, timeFormat: true, theme: true, accentColor: true, profilePhotoUrl: true } as const;
const noStore = { headers: { "Cache-Control": "no-store" } };

// GET /api/account -> { profile, display }
export async function GET() {
  const id = await account();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [profile, display] = await Promise.all([prisma.user.findUnique({ where: { id }, select }), getDisplayPrefs(id)]);
  return NextResponse.json({ profile, display }, noStore);
}

// PATCH /api/account { name?, nickname?, country?, timezone?, currency?, dateFormat?, timeFormat?, theme?, accentColor?,
// display? } -> { profile, display }. Any other key, or a value that isn't one of a list's, refuses the whole change.
export async function PATCH(req: NextRequest) {
  const id = await account();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const patch = profilePatch(await req.json().catch(() => null));
  if (patch.error !== undefined) return NextResponse.json({ error: patch.error }, { status: 400 });
  // The change and its log line together, so a save that answers with an error hasn't changed anything.
  const profile = Object.keys(patch.profile).length
    ? (await prisma.$transaction([
      prisma.user.update({ where: { id }, data: patch.profile as Record<string, string | null>, select }),
      prisma.activityLog.create({ data: { userId: id, module: "SETTINGS", action: "updated", summary: "Updated profile and preferences" } }),
    ]))[0]
    : await prisma.user.findUnique({ where: { id }, select });
  const display = patch.display ? await updateDisplayPrefs(id, patch.display) : await getDisplayPrefs(id);
  return NextResponse.json({ profile, display }, noStore);
}
