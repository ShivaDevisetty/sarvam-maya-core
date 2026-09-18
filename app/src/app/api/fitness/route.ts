import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/fitness - list the current user's entries, newest first
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = (session.user as any).id;
  const role = (session.user as any).role;

  const allowed = await canAccessModule(userId, role, "FITNESS");
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const entries = await prisma.fitnessEntry.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 30,
  });

  return NextResponse.json(entries);
}

// POST /api/fitness - create a new entry
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = (session.user as any).id;
  const role = (session.user as any).role;

  const allowed = await canAccessModule(userId, role, "FITNESS", true); // needs write
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();

  const entry = await prisma.fitnessEntry.create({
    data: {
      userId,
      date: new Date(body.date),
      weightKg: body.weightKg ?? null,
      bodyFatPct: body.bodyFatPct ?? null,
      sleepHours: body.sleepHours ?? null,
      workoutDone: body.workoutDone ?? false,
      workoutType: body.workoutType ?? null,
      caloriesIn: body.caloriesIn ?? null,
      proteinG: body.proteinG ?? null,
      waterLiters: body.waterLiters ?? null,
      notes: body.notes ?? null,
    },
  });

  // Lightweight activity log entry (Admin's Activity & Recovery view)
  await prisma.activityLog.create({
    data: {
      userId,
      module: "FITNESS",
      action: "created",
      entityId: entry.id,
      summary: `Logged fitness entry for ${entry.date.toDateString()}`,
    },
  });

  return NextResponse.json(entry, { status: 201 });
}
