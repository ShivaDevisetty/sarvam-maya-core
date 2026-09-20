import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, getFitnessUser, parseDay } from "@/lib/fitnessApi";
import { DEXA_NUMBER_FIELDS, DEXA_SIGNED_FIELDS } from "@/lib/dexaFields";

const TEXT_FIELDS = ["facility", "scannerModel", "notes"] as const;

// GET /api/fitness/dexa - scans, newest first
export async function GET() {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const scans = await prisma.dexaScan.findMany({ where: { userId: auth.userId }, orderBy: { scanDate: "desc" } });
  return NextResponse.json(scans);
}

// POST /api/fitness/dexa - add a scan
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body) return badRequest("Invalid request");

  const scanDate = parseDay(body.scanDate);
  if (!scanDate) return badRequest("Pick a valid scan date");

  const data: Record<string, number | string | null> = {};
  for (const { key } of DEXA_NUMBER_FIELDS) {
    const raw = body[key];
    if (raw === undefined || raw === null || raw === "") { data[key] = null; continue; }
    const value = Number(raw);
    if (!Number.isFinite(value) || (!DEXA_SIGNED_FIELDS.includes(key) && value < 0)) return badRequest(`${key} must be a valid number`);
    data[key] = key === "restingMetabolicRateKcal" ? Math.round(value) : value;
  }
  for (const field of TEXT_FIELDS) {
    data[field] = typeof body[field] === "string" && body[field].trim() ? body[field].trim() : null;
  }

  const scan = await prisma.dexaScan.create({ data: { userId, scanDate, ...data } });

  await prisma.activityLog.create({
    data: { userId, module: "FITNESS", action: "created", entityId: scan.id, summary: `Added DEXA scan for ${scanDate.toISOString().slice(0, 10)}` },
  });
  return NextResponse.json(scan, { status: 201 });
}

// DELETE /api/fitness/dexa?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return badRequest("id is required");

  const scan = await prisma.dexaScan.findFirst({ where: { id, userId: auth.userId } });
  if (!scan) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.dexaScan.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
