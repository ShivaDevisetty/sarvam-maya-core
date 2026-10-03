import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad } from "@/lib/bankingServer";
import { getFitnessUser, logFitness, removeHealthDocs } from "@/lib/fitnessApi";

// Fitness › Diet phases: a calorie target from a start date to an optional end date. Starting a new diet ends the one
// that is still running the day before. A phase's plan file is a health document with ownerRef "diet:<id>".
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());
const dayBefore = (day: string) => new Date(new Date(`${day}T00:00:00Z`).getTime() - 86400000);
const dto = (p: { id: string; kcalPerDay: number; startDate: Date; endDate: Date | null; notes: string | null; createdAt: Date }) =>
  ({ id: p.id, kcalPerDay: p.kcalPerDay, startDate: p.startDate.toISOString().slice(0, 10), endDate: p.endDate?.toISOString().slice(0, 10) ?? null, notes: p.notes, createdAt: p.createdAt });

function fields(body: Record<string, unknown>, partial: boolean) {
  const out: { kcalPerDay?: number; startDate?: Date; endDate?: Date | null; notes?: string | null } = {};
  if (!partial || body.kcalPerDay !== undefined) {
    const kcal = Number(body.kcalPerDay);
    if (!Number.isInteger(kcal) || kcal < 500 || kcal > 10000) return { error: "Calories per day should be a whole number between 500 and 10,000" };
    out.kcalPerDay = kcal;
  }
  if (!partial || body.startDate !== undefined) {
    if (!isDay(body.startDate)) return { error: "Pick the start date" };
    out.startDate = new Date(body.startDate);
  }
  if (body.endDate !== undefined) {
    if (body.endDate === null || body.endDate === "") out.endDate = null;
    else if (isDay(body.endDate)) out.endDate = new Date(body.endDate);
    else return { error: "The end date is not valid" };
  }
  if (body.notes !== undefined) out.notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;
  return { data: out };
}

// GET /api/fitness/phases - newest first
export async function GET() {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const rows = await prisma.dietPhase.findMany({ where: { userId: auth.userId }, orderBy: { startDate: "desc" } });
  return NextResponse.json(rows.map(dto));
}

// POST /api/fitness/phases { kcalPerDay, startDate, endDate?, notes? }
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const f = fields(body, false);
  if (f.error) return bad(f.error);
  const data = f.data!;
  if (data.endDate && data.endDate < data.startDate!) return bad("The end date is before the start date");

  // The diet running when this one starts ends the day before.
  const start = data.startDate!;
  await prisma.dietPhase.updateMany({ where: { userId, startDate: { lt: start }, OR: [{ endDate: null }, { endDate: { gte: start } }] }, data: { endDate: dayBefore(body.startDate) } });
  const row = await prisma.dietPhase.create({ data: { userId, kcalPerDay: data.kcalPerDay!, startDate: start, endDate: data.endDate ?? null, notes: data.notes ?? null } });
  await logFitness(userId, "created", row.id, `Started a ${row.kcalPerDay} kcal/day diet`);
  return NextResponse.json(dto(row), { status: 201 });
}

// PATCH /api/fitness/phases { id, ...fields } - also used by "End diet" (endDate = today)
export async function PATCH(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.dietPhase.findFirst({ where: { id: body.id, userId } });
  if (!existing) return bad("Not found", 404);
  const f = fields(body, true);
  if (f.error) return bad(f.error);
  const start = f.data!.startDate ?? existing.startDate, end = f.data!.endDate === undefined ? existing.endDate : f.data!.endDate;
  if (end && end < start) return bad("The end date is before the start date");
  const row = await prisma.dietPhase.update({ where: { id: existing.id }, data: f.data! });
  await logFitness(userId, "updated", row.id, `Updated the ${row.kcalPerDay} kcal/day diet`);
  return NextResponse.json(dto(row));
}

// DELETE /api/fitness/phases?id=... - its attached plan moves to Files › Trash
export async function DELETE(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  const existing = await prisma.dietPhase.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);
  await removeHealthDocs(userId, { ownerRef: `diet:${id}` });
  await prisma.dietPhase.delete({ where: { id } });
  await logFitness(userId, "deleted", id, `Deleted the ${existing.kcalPerDay} kcal/day diet`);
  return NextResponse.json({ ok: true });
}
