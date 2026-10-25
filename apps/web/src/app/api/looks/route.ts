import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isLookKind, parseLook } from "@/lib/looks";

// Until `prisma migrate deploy` has created item_looks on a database (Prisma error P2021), badges show their default
// pictures and saving says so, instead of the pages failing.
const missingTable = (error: unknown) => (error as { code?: string } | null)?.code === "P2021";
const notSetUp = () => NextResponse.json({ error: "Pictures can't be saved yet: this database needs its latest update (prisma migrate deploy)." }, { status: 503 });

// Pictures and colours for things listed in the modules (lib/looks.ts), shared by the data owner's accounts.
async function ownerId() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? dataOwnerOf(user.id) : null;
}

// GET /api/looks -> [{ kind, key, icon, color }]
export async function GET() {
  const owner = await ownerId();
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await prisma.itemLook.findMany({ where: { userId: owner }, select: { kind: true, key: true, icon: true, color: true } }));
  } catch (error) {
    if (missingTable(error)) return NextResponse.json([]);
    throw error;
  }
}

// PUT /api/looks { kind, key, icon, color } -> the saved look
export async function PUT(req: NextRequest) {
  const owner = await ownerId();
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const look = parseLook(await req.json().catch(() => null));
  if ("error" in look) return NextResponse.json({ error: look.error }, { status: 400 });
  const { kind, key, icon, color } = look;
  try {
    await prisma.itemLook.upsert({ where: { userId_kind_key: { userId: owner, kind, key } }, create: { userId: owner, kind, key, icon, color }, update: { icon, color } });
  } catch (error) {
    if (missingTable(error)) return notSetUp();
    throw error;
  }
  return NextResponse.json({ kind, key, icon, color });
}

// DELETE /api/looks?kind=&key= -> back to the default look
export async function DELETE(req: NextRequest) {
  const owner = await ownerId();
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind");
  const key = req.nextUrl.searchParams.get("key")?.trim();
  if (!isLookKind(kind) || !key) return NextResponse.json({ error: "Expected ?kind=&key=" }, { status: 400 });
  try {
    await prisma.itemLook.deleteMany({ where: { userId: owner, kind, key } });
  } catch (error) {
    if (missingTable(error)) return notSetUp();
    throw error;
  }
  return NextResponse.json({ ok: true });
}
