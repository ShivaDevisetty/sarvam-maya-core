import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  const allowed = isAdmin(user.role);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

// A due date from the client: a YYYY-MM-DD day or an ISO timestamp; "bad" when it is not a real date.
function dueFrom(value: unknown): Date | null | "bad" {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return "bad";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "bad" : date;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view") ?? "all";
  const list = searchParams.get("list");
  const where: { userId: string; completed?: boolean; important?: boolean; dueDate?: { not: null }; list?: string } = { userId: user.id };

  if (view === "active" || view === "my-day") where.completed = false;
  if (view === "important") where.important = true;
  if (view === "planned") where.dueDate = { not: null };
  if (list) where.list = list;

  const tasks = await prisma.task.findMany({
    where,
    // Your drag-and-drop order first (position), then the automatic order for tasks never moved.
    orderBy: [{ completed: "asc" }, { position: { sort: "asc", nulls: "last" } }, { important: "desc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  const due = body.dueDate === undefined ? null : dueFrom(body.dueDate);
  if (due === "bad") return NextResponse.json({ error: "That date is not valid" }, { status: 400 });

  // Once you've reordered, a new task goes to the top of your order.
  const first = await prisma.task.aggregate({ where: { userId: user.id, completed: false }, _min: { position: true } });
  const task = await prisma.task.create({
    data: {
      userId: user.id,
      position: first._min.position === null ? null : first._min.position - 1,
      title,
      notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
      list: typeof body.list === "string" && body.list.trim() ? body.list.trim() : "Tasks",
      dueDate: due,
      important: body.important === true,
    },
  });

  return NextResponse.json(task, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  // { order: [id, id, ...] } saves a drag-and-drop order. Only this user's tasks are touched.
  if (Array.isArray(body.order)) {
    const ids = body.order.filter((id: unknown): id is string => typeof id === "string").slice(0, 2000);
    await prisma.$transaction(ids.map((id: string, index: number) => prisma.task.updateMany({ where: { id, userId: user.id }, data: { position: index } })));
    return NextResponse.json({ ok: true });
  }
  if (typeof body.id !== "string") return NextResponse.json({ error: "Task id is required" }, { status: 400 });

  const existing = await prisma.task.findFirst({ where: { id: body.id, userId: user.id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (typeof body.title === "string" && !body.title.trim()) return NextResponse.json({ error: "A task needs a title" }, { status: 400 });
  const due = body.dueDate === undefined ? undefined : dueFrom(body.dueDate);
  if (due === "bad") return NextResponse.json({ error: "That date is not valid" }, { status: 400 });

  const task = await prisma.task.update({
    where: { id: body.id },
    data: {
      ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
      ...(typeof body.notes === "string" ? { notes: body.notes.trim() || null } : {}),
      ...(typeof body.completed === "boolean" ? { completed: body.completed } : {}),
      ...(typeof body.important === "boolean" ? { important: body.important } : {}),
      ...(typeof body.list === "string" && body.list.trim() ? { list: body.list.trim() } : {}),
      ...(due !== undefined ? { dueDate: due } : {}),
    },
  });

  return NextResponse.json(task);
}

export async function DELETE(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Task id is required" }, { status: 400 });

  await prisma.task.deleteMany({ where: { id, userId: user.id } });
  return new NextResponse(null, { status: 204 });
}
