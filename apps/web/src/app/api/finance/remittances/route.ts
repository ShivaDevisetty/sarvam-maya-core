import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser } from "@/lib/expensesServer";
import { isDateKey } from "@/lib/budgetPeriods";

const date = z.string().refine(isDateKey, "Use a real date (YYYY-MM-DD).").nullable().optional();
const schema = z.object({
  recipientAlias: z.string().trim().min(1).max(80),
  provider: z.string().trim().max(80).nullable().optional(),
  reference: z.string().trim().max(120).nullable().optional(),
  sourceCurrency: z.enum(["USD", "INR"]),
  destinationCurrency: z.enum(["USD", "INR"]),
  sourceAmount: z.number().finite().positive().max(1e12),
  destinationAmount: z.number().finite().positive().max(1e12),
  feeAmount: z.number().finite().min(0).max(1e12).default(0),
  effectiveRate: z.number().finite().positive().nullable().optional(),
  status: z.enum(["PLANNED", "SENT", "SETTLED", "CANCELLED"]).default("PLANNED"),
  sentOn: date,
  estimatedOn: date,
  settledOn: date,
  notes: z.string().trim().max(500).nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.sourceCurrency === value.destinationCurrency) ctx.addIssue({ code: "custom", path: ["destinationCurrency"], message: "Use different currencies for a remittance." });
});

const dto = (row: any) => ({ ...row, sourceAmount: Number(row.sourceAmount), destinationAmount: Number(row.destinationAmount), feeAmount: Number(row.feeAmount), effectiveRate: row.effectiveRate === null ? null : Number(row.effectiveRate) });

// Tracking only: this route never creates or settles a Cashflow transaction.
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const yearStart = new Date(new Date().getFullYear(), 0, 1);
  const rows = await prisma.remittance.findMany({ where: { userId: auth.userId, createdAt: { gte: yearStart } }, orderBy: { createdAt: "desc" }, take: 200 });
  // Year to date counts money that actually left: sent or settled, not planned or cancelled.
  const ytd = rows.filter((row) => row.status === "SENT" || row.status === "SETTLED").reduce<Record<string, number>>((totals, row) => { totals[row.sourceCurrency] = (totals[row.sourceCurrency] ?? 0) + Number(row.sourceAmount) + Number(row.feeAmount); return totals; }, {});
  return NextResponse.json({ rows: rows.map(dto), ytd });
}

export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message ?? "Invalid remittance");
  const data = parsed.data;
  const userId = auth.userId!;
  // The record and its activity-log line together, so a failed log can't leave a saved row behind a 500.
  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.remittance.create({ data: {
      userId, recipientAlias: data.recipientAlias, provider: data.provider ?? null, reference: data.reference ?? null,
      sourceCurrency: data.sourceCurrency, destinationCurrency: data.destinationCurrency, sourceAmount: data.sourceAmount,
      destinationAmount: data.destinationAmount, feeAmount: data.feeAmount, effectiveRate: data.effectiveRate ?? data.destinationAmount / data.sourceAmount,
      status: data.status, sentOn: data.sentOn ? new Date(data.sentOn) : null, estimatedOn: data.estimatedOn ? new Date(data.estimatedOn) : null,
      settledOn: data.settledOn ? new Date(data.settledOn) : null, notes: data.notes ?? null,
    } });
    await tx.activityLog.create({ data: { userId, module: "FINANCE", action: "created", entityId: created.id, summary: `Tracked a remittance to ${created.recipientAlias}` } });
    return created;
  });
  return NextResponse.json(dto(row), { status: 201 });
}
