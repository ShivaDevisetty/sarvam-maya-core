import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cleanListName, DEFAULT_LIST, orderLists } from "@/lib/taskLists";

// To-Do's lists ("categories"), saved even while empty (TaskList). Admin only, like To-Do, on the data owner's tasks.
// A list's colour and icon are its ItemLook (kind "task-list"), so a rename moves that too. "Tasks" is built in.
async function owner() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? dataOwnerOf(user.id) : null;
}
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const LOOK = "task-list";
const MAX_LISTS = 100;
const clash = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
// An existing list is named as stored (older task lists were saved trimmed, not cleaned), so match it exactly.
const storedName = (raw: unknown) => (typeof raw === "string" ? raw.trim() : "");
const nextPosition = async (userId: string) => ((await prisma.taskList.aggregate({ where: { userId }, _max: { position: true } }))._max.position ?? -1) + 1;
async function exists(userId: string, name: string) {
  const [row, task] = await Promise.all([
    prisma.taskList.findUnique({ where: { userId_name: { userId, name } }, select: { id: true } }),
    prisma.task.findFirst({ where: { userId, list: name }, select: { id: true } }),
  ]);
  return { row, any: !!(row || task) };
}

// GET /api/tasks/lists -> { lists: ["Tasks", ...] }
export async function GET() {
  const userId = await owner();
  if (!userId) return bad("Unauthorized", 401);
  const [saved, used] = await Promise.all([
    prisma.taskList.findMany({ where: { userId }, select: { name: true, position: true } }),
    prisma.task.findMany({ where: { userId }, distinct: ["list"], select: { list: true } }),
  ]);
  return NextResponse.json({ lists: orderLists(saved, used.map((t) => t.list)) });
}

// POST /api/tasks/lists { name } -> 201 { name }: saves a list (an existing name is fine, nothing changes)
export async function POST(req: NextRequest) {
  const userId = await owner();
  if (!userId) return bad("Unauthorized", 401);
  const name = cleanListName((await req.json().catch(() => null))?.name);
  if (!name) return bad("A list needs a name.");
  if (name === DEFAULT_LIST || (await exists(userId, name)).row) return NextResponse.json({ name }, { status: 201 });
  if ((await prisma.taskList.count({ where: { userId } })) >= MAX_LISTS) return bad(`That's the most lists To-Do keeps (${MAX_LISTS}).`);
  try {
    await prisma.taskList.create({ data: { userId, name, position: await nextPosition(userId) } });
  } catch (e) {
    if (!clash(e)) throw e; // saved by another tab a moment ago: the same outcome
  }
  return NextResponse.json({ name }, { status: 201 });
}

// PATCH /api/tasks/lists { name, newName } -> { name }: renames a list, its tasks and its colour together
export async function PATCH(req: NextRequest) {
  const userId = await owner();
  if (!userId) return bad("Unauthorized", 401);
  const body = await req.json().catch(() => null);
  const from = storedName(body?.name), to = cleanListName(body?.newName);
  if (!from || !to) return bad("Give the list and its new name.");
  if (from === DEFAULT_LIST || to === DEFAULT_LIST) return bad(`"${DEFAULT_LIST}" is the built-in list.`);
  if (from === to) return NextResponse.json({ name: to });
  const [source, target] = await Promise.all([exists(userId, from), exists(userId, to)]);
  if (!source.any) return bad("That list isn't there any more.", 404);
  if (target.any) return bad(`There's already a list called "${to}".`, 409);
  try {
    await prisma.$transaction([
      source.row
        ? prisma.taskList.update({ where: { id: source.row.id }, data: { name: to } })
        : prisma.taskList.create({ data: { userId, name: to, position: await nextPosition(userId) } }), // a list only tasks carried
      prisma.task.updateMany({ where: { userId, list: from }, data: { list: to } }),
      prisma.itemLook.deleteMany({ where: { userId, kind: LOOK, key: to } }), // a leftover look of a deleted list
      prisma.itemLook.updateMany({ where: { userId, kind: LOOK, key: from }, data: { key: to } }),
    ]);
  } catch (e) {
    // Another tab took the name between the check and the write: the unique index refused it and nothing changed.
    if (clash(e)) return bad(`There's already a list called "${to}".`, 409);
    throw e;
  }
  return NextResponse.json({ name: to });
}

// DELETE /api/tasks/lists?name=… -> { moved }: deletes a list; its tasks move to "Tasks"
export async function DELETE(req: NextRequest) {
  const userId = await owner();
  if (!userId) return bad("Unauthorized", 401);
  const name = storedName(req.nextUrl.searchParams.get("name"));
  if (!name) return bad("Which list?");
  if (name === DEFAULT_LIST) return bad(`"${DEFAULT_LIST}" is the built-in list.`);
  // Idempotent: a retry after a lost response finds nothing and answers { moved: 0 }.
  const [moved] = await prisma.$transaction([
    prisma.task.updateMany({ where: { userId, list: name }, data: { list: DEFAULT_LIST } }),
    prisma.taskList.deleteMany({ where: { userId, name } }),
    prisma.itemLook.deleteMany({ where: { userId, kind: LOOK, key: name } }),
  ]);
  return NextResponse.json({ moved: moved.count });
}
