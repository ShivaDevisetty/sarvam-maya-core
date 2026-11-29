import { NextRequest, NextResponse } from "next/server";
import { z } from "@/lib/zod";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";
import { checkBudgetRecordBatchQuota, checkExpenseQuota } from "@/lib/quotas";
import { SPLIT_MODES, splitMinor, toMinor } from "@/lib/splitBill";

// POST /api/expenses/split: Settings › More › Bill Splitter (lib/splitBill.ts). Your share becomes a Cashflow expense
// from the account you paid with; each other person's share becomes money they owe you in Cashflow › Loans (an owed/
// lent entry, RECEIVABLE). All of it is written in one transaction: if any part fails, nothing is saved. The first
// person is you.
const schema = z.object({
  description: z.string().trim().min(1, "Say what the bill was").max(120),
  total: z.number().positive().max(10_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").refine((d) => { const t = new Date(`${d}T00:00:00.000Z`); return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d); }, "That date doesn't exist"),
  accountId: z.string().min(1),
  categoryId: z.string().min(1),
  mode: z.enum(SPLIT_MODES),
  people: z.array(z.object({ name: z.string().trim().min(1, "Give each person a name").max(60), value: z.number().min(0).max(10_000_000) })).min(2).max(20),
});

export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  const account = await prisma.expenseAccount.findFirst({ where: { id: data.accountId, userId, archived: false }, select: { id: true, currency: true } });
  if (!account) return bad("Choose one of your accounts");
  const category = await prisma.expenseCategory.findFirst({ where: { id: data.categoryId, userId }, select: { isIncome: true } });
  if (!category) return bad("Choose one of your categories");
  if (category.isIncome) return bad("A bill needs a spending category, not an income one");

  const values = data.people.map((p) => (data.mode === "amount" ? toMinor(p.value) : Math.round(p.value)));
  const parts = splitMinor(toMinor(data.total), data.mode, values);
  if (typeof parts === "string") return bad(parts);
  const owed = data.people.slice(1).map((p, i) => ({ person: p.name, minor: parts[i + 1] })).filter((o) => o.minor > 0);
  if (!owed.length) return bad("Nobody else has a share");

  const [expenses, records] = await Promise.all([checkExpenseQuota(userId), checkBudgetRecordBatchQuota(userId, owed.length)]);
  if (!expenses.allowed) return bad(expenses.error, 403);
  if (!records.allowed) return bad(records.error, 403);

  const day = new Date(`${data.date}T00:00:00.000Z`);
  const result = await prisma.$transaction(async (tx) => {
    const mine = parts[0] > 0
      ? await tx.expenseTransaction.create({
          data: { userId, type: "EXPENSE", description: `${data.description} (your share)`, categoryId: data.categoryId, currency: account.currency, amount: parts[0] / 100, date: day, accountId: account.id, notes: `Split ${data.people.length} ways with Bill Splitter` },
          select: { id: true },
        })
      : null;
    for (const o of owed) {
      await tx.cashflowEntry.create({ data: { userId, direction: "RECEIVABLE", person: o.person, description: data.description, amount: o.minor / 100, currency: account.currency, startDate: day } });
    }
    return mine;
  });
  await log(userId, "created", result?.id ?? "split", `Split ${data.description} with ${owed.map((o) => o.person).join(", ")}`);

  return NextResponse.json({
    expense: parts[0] > 0 ? { id: result?.id, amount: parts[0] / 100, currency: account.currency } : null,
    owed: owed.map((o) => ({ person: o.person, amount: o.minor / 100, currency: account.currency })),
  }, { status: 201 });
}
