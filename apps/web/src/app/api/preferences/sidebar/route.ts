import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { getSidebarLayout, setSidebarLayout } from "@/lib/preferences";
import { DEFAULT_LAYOUT, toNavLayout } from "@/components/sidebar/navLayout";

// This account's own sidebar groups (Settings > Preferences > Sidebar), kept in User.preferences.sidebar.
async function userId() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? user.id : null;
}

// GET /api/preferences/sidebar -> { layout, custom } (layout is the app's own when nothing is saved)
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const saved = await getSidebarLayout(id);
  return NextResponse.json({ layout: saved ?? DEFAULT_LAYOUT, custom: Boolean(saved) });
}

// PUT /api/preferences/sidebar { sections: [{ label, items: [module ids] }] } - cleaned by toNavLayout before saving
export async function PUT(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const layout = toNavLayout(await req.json().catch(() => null));
  if (!layout) return NextResponse.json({ error: "Expected { sections: [{ label, items }] }" }, { status: 400 });
  await setSidebarLayout(id, layout);
  return NextResponse.json({ layout, custom: true });
}

// DELETE /api/preferences/sidebar - back to the app's own arrangement
export async function DELETE() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await setSidebarLayout(id, null);
  return NextResponse.json({ layout: DEFAULT_LAYOUT, custom: false });
}
