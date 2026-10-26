import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, ownsAccount, ownsCategory, transactionDto, zodMessage } from "@/lib/expensesServer";

const include = {
  category: { select: { id: true, name: true, icon: true, color: true } },
  bankAccount: { select: { id: true, accountName: true } },
  creditCard: { select: { id: true, cardName: true } },
  cashHolding: { select: { id: true, name: true } },
};

function parseAccount(accountId?: string | null) {
  if (!accountId) return {};
  if (accountId.startsWith("accounts:")) return { accountRef: accountId, bankAccountId: accountId.replace("accounts:", "") };
  if (accountId.startsWith("cards:")) return { accountRef: accountId, creditCardId: accountId.replace("cards:", "") };
  if (accountId.startsWith("cash:")) return { accountRef: accountId, cashHoldingId: accountId.replace("cash:", "") };
  return { accountRef: accountId };
}

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/expenses/transactions/<id> - full replace, validated the same way as create
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseTransaction.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const parsed = transactionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  if (data.accountId && !(await ownsAccount(userId, data.accountId))) return bad("That account does not belong to you");
  if (data.toAccountId && !(await ownsAccount(userId, data.toAccountId))) return bad("That destination account does not belong to you");
  if (data.categoryId) {
    if (!(await ownsCategory(userId, data.categoryId))) return bad("That category does not belong to you");
    const category = await prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { isIncome: true } });
    if (data.type === "INCOME" && !category!.isIncome) return bad("An income transaction needs an income category");
    if (data.type === "EXPENSE" && category!.isIncome) return bad("An expense transaction needs a spending category, not an income one");
  }

  const accFields = parseAccount(data.accountId);
  const toAccRef = data.toAccountId || null;

  const row = await prisma.expenseTransaction.update({
    where: { id },
    data: {
      type: data.type, description: data.description, merchant: data.merchant || null,
      categoryId: data.categoryId || null, currency: data.currency, amount: data.amount, date: new Date(`${data.date}T00:00:00.000Z`),
      ...accFields, toAccountRef: toAccRef, tags: data.tags, notes: data.notes || null,
      isRecurring: data.isRecurring, frequency: data.isRecurring ? data.frequency : null,
      recurringEnds: data.isRecurring && data.recurringEnds ? new Date(`${data.recurringEnds}T00:00:00.000Z`) : null,
    },
    include,
  });
  await log(userId, "updated", row.id, `Updated ${data.type.toLowerCase()} ${data.description}`);
  return NextResponse.json(transactionDto(row));
}

// DELETE /api/expenses/transactions/<id>
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseTransaction.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await prisma.expenseTransaction.delete({ where: { id } });
  await log(userId, "deleted", id, `Deleted ${existing.type.toLowerCase()} ${existing.description}`);
  return NextResponse.json({ ok: true });
}
