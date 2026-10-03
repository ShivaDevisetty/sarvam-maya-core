import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad } from "@/lib/bankingServer";
import { getFitnessUser, logFitness } from "@/lib/fitnessApi";

// Fitness › Notes: dated free-text notes shown in the timeline.
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());
const dto = (n: { id: string; date: Date; text: string; createdAt: Date }) => ({ id: n.id, date: n.date.toISOString().slice(0, 10), text: n.text, createdAt: n.createdAt });
const cleanText = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 2000) : "");

export async function GET() {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const rows = await prisma.fitnessNote.findMany({ where: { userId: auth.userId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 2000 });
  return NextResponse.json(rows.map(dto));
}

// POST /api/fitness/notes { date, text }
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => null);
  const text = cleanText(body?.text);
  if (!text) return bad("Write something first");
  if (!isDay(body?.date)) return bad("Pick a date");
  const row = await prisma.fitnessNote.create({ data: { userId: auth.userId!, date: new Date(body.date), text } });
  await logFitness(auth.userId!, "created", row.id, "Added a fitness note");
  return NextResponse.json(dto(row), { status: 201 });
}

// PATCH /api/fitness/notes { id, date?, text? }
export async function PATCH(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.fitnessNote.findFirst({ where: { id: body.id, userId: auth.userId } });
  if (!existing) return bad("Not found", 404);
  const data: { date?: Date; text?: string } = {};
  if (body.date !== undefined) { if (!isDay(body.date)) return bad("Pick a date"); data.date = new Date(body.date); }
  if (body.text !== undefined) { const text = cleanText(body.text); if (!text) return bad("A note can't be empty"); data.text = text; }
  const row = await prisma.fitnessNote.update({ where: { id: existing.id }, data });
  await logFitness(auth.userId!, "updated", row.id, "Edited a fitness note");
  return NextResponse.json(dto(row));
}

// DELETE /api/fitness/notes?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  const existing = await prisma.fitnessNote.findFirst({ where: { id, userId: auth.userId } });
  if (!existing) return bad("Not found", 404);
  await prisma.fitnessNote.delete({ where: { id } });
  await logFitness(auth.userId!, "deleted", id, "Deleted a fitness note");
  return NextResponse.json({ ok: true });
}
