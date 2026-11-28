import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { getCategoryLook, updateCategoryLook } from "@/lib/preferences";
import { CATEGORY_PACKS, CATEGORY_SHAPES } from "@/lib/categoryLook";

// This account's category picture look (lib/categoryLook.ts): the artwork pack and the background shape, kept in
// User.preferences.categoryIcons and read by the web app and the Flutter app. Like the display settings, admin only.
async function userId() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? user.id : null;
}

// The packs, without their file lists (the clients only need what to show and whether it can be chosen).
const packs = () => CATEGORY_PACKS.map(({ files, ...pack }) => ({ ...pack, mapped: Object.keys(files).length }));

// GET /api/preferences/category-icons -> { pack, shape, shapes, packs }
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ ...(await getCategoryLook(id)), shapes: CATEGORY_SHAPES, packs: packs() });
}

// PATCH /api/preferences/category-icons { pack?, shape? } - an unknown shape or a pack that can't be chosen is refused
export async function PATCH(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  if ("shape" in body && body.shape !== null && !(CATEGORY_SHAPES as readonly unknown[]).includes(body.shape)) {
    return NextResponse.json({ error: `shape must be one of: ${CATEGORY_SHAPES.join(", ")}, or null` }, { status: 400 });
  }
  if ("pack" in body && body.pack !== null && !CATEGORY_PACKS.some((p) => p.id === body.pack && (p.status === "installed" || p.status === "partial"))) {
    return NextResponse.json({ error: "That pack isn't installed" }, { status: 400 });
  }
  return NextResponse.json(await updateCategoryLook(id, body));
}
