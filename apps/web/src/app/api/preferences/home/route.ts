import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { getHomeLayout, setHomeLayout } from "@/lib/preferences";
import { DEFAULT_HOME, toHomeLayout } from "@/lib/homeLayout";

// This account's Home cards (ADR 0018), kept in User.preferences.home. Home is the admin's (members start in Spending).
async function userId() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? user.id : null;
}

// GET /api/preferences/home -> { widgets, custom }
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getHomeLayout(id));
}

// PUT /api/preferences/home { widgets: [{ id, w, h, visible }] } - cleaned by toHomeLayout before saving
export async function PUT(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const widgets = toHomeLayout(await req.json().catch(() => null));
  if (!widgets) return NextResponse.json({ error: "Expected { widgets: [{ id, w, h, visible }] }" }, { status: 400 });
  await setHomeLayout(id, widgets);
  return NextResponse.json({ widgets, custom: true });
}

// DELETE /api/preferences/home - back to the default layout
export async function DELETE() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await setHomeLayout(id, null);
  return NextResponse.json({ widgets: DEFAULT_HOME, custom: false });
}
