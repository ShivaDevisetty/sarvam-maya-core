import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser } from "@/lib/expensesServer";

const schema = z.object({ baseCurrency: z.enum(["USD", "INR"]), quoteCurrency: z.enum(["USD", "INR"]), direction: z.enum(["AT_OR_ABOVE", "AT_OR_BELOW"]).default("AT_OR_ABOVE"), rate: z.number().finite().positive().max(1e9) }).refine((value) => value.baseCurrency !== value.quoteCurrency, { message: "Choose two different currencies." });
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  return NextResponse.json(await prisma.fxThreshold.findMany({ where: { userId: auth.userId }, orderBy: { createdAt: "desc" }, take: 50 }));
}
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Invalid FX threshold");
  const row = await prisma.fxThreshold.create({ data: { ...parsed.data, userId: auth.userId } });
  return NextResponse.json(row, { status: 201 });
}
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  await prisma.fxThreshold.deleteMany({ where: { id, userId: auth.userId } });
  return new NextResponse(null, { status: 204 });
}
