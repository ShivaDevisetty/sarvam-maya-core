import { NextRequest, NextResponse } from "next/server";
import { z } from "@/lib/zod";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser } from "@/lib/expensesServer";
import { isDateKey } from "@/lib/budgetPeriods";
import { CURRENCIES } from "@/lib/expensesTypes";

const input = z.object({
  subscriptionId: z.string().min(1),
  amount: z.number().finite().positive().max(1e9),
  currency: z.enum(CURRENCIES),
  chargedOn: z.string().refine(isDateKey, "Use a real date (YYYY-MM-DD)."),
  confirmed: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const subscriptionId = req.nextUrl.searchParams.get("subscriptionId");
  if (!subscriptionId) return bad("subscriptionId is required");
  const owned = await prisma.subscription.findFirst({ where: { id: subscriptionId, userId: auth.userId }, select: { id: true } });
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const rows = await prisma.subscriptionCharge.findMany({ where: { subscriptionId }, orderBy: { chargedOn: "desc" }, take: 120 });
  return NextResponse.json(rows.map((row) => ({ ...row, amount: Number(row.amount), chargedOn: row.chargedOn.toISOString().slice(0, 10) })));
}

export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Invalid charge");
  const data = parsed.data;
  const owned = await prisma.subscription.findFirst({ where: { id: data.subscriptionId, userId: auth.userId }, select: { id: true } });
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = await prisma.subscriptionCharge.upsert({
    where: { subscriptionId_chargedOn_amount: { subscriptionId: data.subscriptionId, chargedOn: new Date(data.chargedOn), amount: data.amount } },
    create: { subscriptionId: data.subscriptionId, amount: data.amount, currency: data.currency, chargedOn: new Date(data.chargedOn), confirmed: data.confirmed },
    update: { currency: data.currency, confirmed: data.confirmed },
  });
  return NextResponse.json({ ...row, amount: Number(row.amount), chargedOn: row.chargedOn.toISOString().slice(0, 10) }, { status: 201 });
}
