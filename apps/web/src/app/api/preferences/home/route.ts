import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { getHomeLayout, setHomeLayout } from "@/lib/preferences";
import { defaultHome, toHomeLayout } from "@/lib/homeLayout";

// This account's own Home cards (ADR 0018), kept in User.preferences.home: every signed-in account, the admin and
// members alike, always under its own id (a userId in the body is never read). A member's layout keeps only the widgets
// their data allows (lib/homeLayout.ts widgetAllowed).
async function account() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAuthorizedUser(user.role) ? { id: user.id, role: String(user.role) } : null;
}

// GET /api/preferences/home -> { widgets, custom }
export async function GET() {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getHomeLayout(me.id, me.role));
}

// PUT /api/preferences/home { widgets: [{ id, w, h, visible }] } - cleaned by toHomeLayout before saving
export async function PUT(req: NextRequest) {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const widgets = toHomeLayout(await req.json().catch(() => null), me.role);
  if (!widgets) return NextResponse.json({ error: "Expected { widgets: [{ id, w, h, visible }] }" }, { status: 400 });
  await setHomeLayout(me.id, widgets);
  return NextResponse.json({ widgets, custom: true });
}

// DELETE /api/preferences/home - back to the default layout
export async function DELETE() {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await setHomeLayout(me.id, null);
  return NextResponse.json({ widgets: defaultHome(me.role), custom: false });
}
