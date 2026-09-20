import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, getFitnessUser, parseDay } from "@/lib/fitnessApi";
import { WORKOUT_TYPES } from "@/lib/fitnessTypes";

// GET /api/fitness - weight and workout entries for the current user, newest first
export async function GET() {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const entries = await prisma.fitnessEntry.findMany({
    where: { userId: auth.userId },
    orderBy: { date: "desc" },
    take: 90,
  });
  return NextResponse.json(entries);
}

// POST /api/fitness - save weight and/or a workout for one date (one row per date)
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body) return badRequest("Invalid request");

  const date = parseDay(body.date);
  if (!date) return badRequest("Pick a valid date");

  const data: { weightKg?: number; workoutDone?: boolean; workoutType?: string; notes?: string | null } = {};

  if (body.weightKg !== undefined) {
    const weight = Number(body.weightKg);
    if (!Number.isFinite(weight) || weight < 20 || weight > 400) return badRequest("Weight must be between 20 and 400 kg");
    data.weightKg = Math.round(weight * 10) / 10;
  }
  if (body.workoutType !== undefined) {
    if (!(WORKOUT_TYPES as readonly string[]).includes(body.workoutType)) return badRequest(`Workout type must be one of ${WORKOUT_TYPES.join(", ")}`);
    data.workoutDone = true;
    data.workoutType = body.workoutType;
    data.notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null;
  }
  if (data.weightKg === undefined && data.workoutType === undefined) return badRequest("Nothing to save");

  const existing = await prisma.fitnessEntry.findFirst({ where: { userId, date } });
  const entry = existing
    ? await prisma.fitnessEntry.update({ where: { id: existing.id }, data })
    : await prisma.fitnessEntry.create({ data: { userId, date, ...data } });

  await prisma.activityLog.create({
    data: {
      userId,
      module: "FITNESS",
      action: existing ? "updated" : "created",
      entityId: entry.id,
      summary: `${data.weightKg !== undefined ? "Logged weight" : "Logged workout"} for ${date.toISOString().slice(0, 10)}`,
    },
  });

  return NextResponse.json(entry, { status: existing ? 200 : 201 });
}

// DELETE /api/fitness?id=...&part=weight|workout - clear one part of an entry; the row goes when nothing is left
export async function DELETE(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  const part = req.nextUrl.searchParams.get("part");
  if (!id || (part !== "weight" && part !== "workout")) return badRequest("id and part (weight or workout) are required");

  const entry = await prisma.fitnessEntry.findFirst({ where: { id, userId } });
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const remaining = part === "weight" ? entry.workoutDone : entry.weightKg !== null;
  if (!remaining) {
    await prisma.fitnessEntry.delete({ where: { id } });
  } else {
    await prisma.fitnessEntry.update({
      where: { id },
      data: part === "weight" ? { weightKg: null } : { workoutDone: false, workoutType: null, notes: null },
    });
  }
  return NextResponse.json({ ok: true });
}
