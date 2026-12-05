import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { addRecent, clearRecents, getShortcuts, reorderFavorites, setFavorite, setFavorites } from "@/lib/preferences";
import { MAX_FAVORITES, toShortcut } from "@/lib/shortcuts";

// This account's favorites and recent pages (ADR 0029, U07, U19), kept in User.preferences.shortcuts: every signed-in
// account, the admin and members alike, always under its own id (a userId in the body is never read). Pages only, never
// records; anything the account's role can't open is dropped on the way in and out (lib/shortcuts.ts).
async function account() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAuthorizedUser(user.role) ? { id: user.id, role: String(user.role) } : null;
}

// GET /api/preferences/shortcuts -> { favorites: [{ route, label }], recents: [...] }
export async function GET() {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getShortcuts(me.id, me.role));
}

// PUT /api/preferences/shortcuts { favorites: [{ route, label }] } - replaces the favorites (cleaned, at most 12)
export async function PUT(req: NextRequest) {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.favorites)) return NextResponse.json({ error: "Expected { favorites: [{ route, label }] }" }, { status: 400 });
  return NextResponse.json(await setFavorites(me.id, me.role, body.favorites));
}

// POST /api/preferences/shortcuts
//   { recent: { route, label } }              - a page just opened goes first in Recent
//   { favorite: { route, label }, on: bool }  - one star tap, merged on the server; 409 when Favorites is full
//   { order: [route, ...] }                    - a new order for Favorites, merged with what's stored (lib/shortcuts.ts withOrder)
export async function POST(req: NextRequest) {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (body?.order !== undefined) {
    if (!Array.isArray(body.order) || body.order.length > MAX_FAVORITES || !body.order.every((r: unknown) => typeof r === "string" && r.length <= 200)) {
      return NextResponse.json({ error: `Expected { order: [route, ...] } with at most ${MAX_FAVORITES} routes` }, { status: 400 });
    }
    return NextResponse.json(await reorderFavorites(me.id, me.role, body.order));
  }
  if (body?.favorite !== undefined) {
    const page = toShortcut(body.favorite);
    if (!page || typeof body.on !== "boolean") return NextResponse.json({ error: "Expected { favorite: { route, label }, on: true | false } for a page" }, { status: 400 });
    const next = await setFavorite(me.id, me.role, page, body.on);
    if (next === "full") return NextResponse.json({ error: `Favorites holds ${MAX_FAVORITES} pages. Remove one first.` }, { status: 409 });
    return NextResponse.json(next);
  }
  const page = toShortcut(body?.recent);
  if (!page) return NextResponse.json({ error: "Expected { recent: { route, label } } for a page" }, { status: 400 });
  return NextResponse.json(await addRecent(me.id, me.role, page));
}

// DELETE /api/preferences/shortcuts - clears Recent (favorites stay)
export async function DELETE() {
  const me = await account();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await clearRecents(me.id, me.role));
}
