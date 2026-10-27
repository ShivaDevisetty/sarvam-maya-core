import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { bad, cleanBody, toDto } from "@/lib/bankingServer";
import { fitnessDelegates, getFitnessSection, getFitnessUser, logFitness, removeHealthDocs } from "@/lib/fitnessApi";
import { checkHealthQuota } from "@/lib/quotas";

type Ctx = { params: Promise<{ section: string }> };

// The daily log allows one row per date (unique userId + date).
const duplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
const DUPLICATE = "There is already a daily log for that date. Edit that one instead.";

// GET /api/fitness/<section> - this user's records
export async function GET(_req: NextRequest, { params }: Ctx) {
  const cfg = getFitnessSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const rows = await fitnessDelegates[cfg.key].findMany({ where: { userId: auth.userId }, orderBy: cfg.orderBy, take: 1000 });
  return NextResponse.json(rows.map((row: any) => toDto(cfg, row)));
}

// POST /api/fitness/<section> - add a record
export async function POST(req: NextRequest, { params }: Ctx) {
  const cfg = getFitnessSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const quota = await checkHealthQuota(userId);
  if (!quota.allowed) return bad(quota.error, 403);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const cleaned = await cleanBody(cfg, body, userId, false);
  if (cleaned.error) return bad(cleaned.error);

  let row;
  try { row = await fitnessDelegates[cfg.key].create({ data: { userId, ...cleaned.data } }); } catch (error) { if (duplicate(error)) return bad(DUPLICATE, 409); throw error; }
  const dto = toDto(cfg, row);
  await logFitness(userId, "created", row.id, `Added ${cfg.singular} ${cfg.title(dto as any)}`);
  return NextResponse.json(dto, { status: 201 });
}

// PATCH /api/fitness/<section> - update fields of one record by id; leave a field out to keep it
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const cfg = getFitnessSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await fitnessDelegates[cfg.key].findFirst({ where: { id: body.id, userId } });
  if (!existing) return bad("Not found", 404);

  const cleaned = await cleanBody(cfg, body, userId, true);
  if (cleaned.error) return bad(cleaned.error);
  if (Object.keys(cleaned.data!).length === 0) return bad("Nothing to update");

  let row;
  try { row = await fitnessDelegates[cfg.key].update({ where: { id: existing.id }, data: cleaned.data }); } catch (error) { if (duplicate(error)) return bad(DUPLICATE, 409); throw error; }
  const dto = toDto(cfg, row);
  await logFitness(userId, "updated", row.id, `Updated ${cfg.singular} ${cfg.title(dto as any)}`);
  return NextResponse.json(dto);
}

// DELETE /api/fitness/<section>?id=... - also removes the record's documents
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const cfg = getFitnessSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  const existing = await fitnessDelegates[cfg.key].findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await removeHealthDocs(userId, { ownerRef: `${cfg.key}:${id}` });
  await fitnessDelegates[cfg.key].delete({ where: { id } });
  await logFitness(userId, "deleted", id, `Deleted ${cfg.singular} ${cfg.title(toDto(cfg, existing) as any)}`);
  return NextResponse.json({ ok: true });
}
