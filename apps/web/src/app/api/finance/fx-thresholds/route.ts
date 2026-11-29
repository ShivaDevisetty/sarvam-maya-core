import { NextRequest, NextResponse } from "next/server";
import { z } from "@/lib/zod";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser } from "@/lib/expensesServer";

const schema = z.object({ baseCurrency: z.enum(["USD", "INR"]), quoteCurrency: z.enum(["USD", "INR"]), direction: z.enum(["AT_OR_ABOVE", "AT_OR_BELOW"]).default("AT_OR_ABOVE"), rate: z.number().finite().positive().max(1e9) }).refine((value) => value.baseCurrency !== value.quoteCurrency, { message: "Choose two different currencies." });
const MAX_THRESHOLDS = 50;
// Prisma returns the rate as a Decimal, which JSON turns into a string; clients get a number.
const dto = <T extends { rate: unknown }>(row: T) => ({ ...row, rate: Number(row.rate) });

export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const rows = await prisma.fxThreshold.findMany({ where: { userId: auth.userId }, orderBy: { createdAt: "desc" }, take: MAX_THRESHOLDS });
  return NextResponse.json(rows.map(dto));
}
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Invalid FX threshold");
  if ((await prisma.fxThreshold.count({ where: { userId: auth.userId } })) >= MAX_THRESHOLDS) return bad(`Keep at most ${MAX_THRESHOLDS} rate targets.`);
  try {
    const row = await prisma.fxThreshold.create({ data: { ...parsed.data, userId: auth.userId } });
    return NextResponse.json(dto(row), { status: 201 });
  } catch (error) {
    // The same pair, direction and rate already saved (the unique index): say so instead of a 500.
    if ((error as { code?: string })?.code === "P2002") return bad("That rate target is already saved.", 409);
    throw error;
  }
}
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  await prisma.fxThreshold.deleteMany({ where: { id, userId: auth.userId } });
  return new NextResponse(null, { status: 204 });
}
