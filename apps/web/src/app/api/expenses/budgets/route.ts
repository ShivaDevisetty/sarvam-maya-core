import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { budgetSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";

const dto = (row: {
  id: string;
  name: string;
  currency: string;
  amount: unknown;
  period: string;
  categoryIds: string[];
  isIncome: boolean;
  pinned: boolean;
  colour: string;
}) => ({
  id: row.id,
  name: row.name,
  currency: row.currency,
  amount: String(row.amount),
  period: row.period,
  categoryIds: row.categoryIds,
  isIncome: row.isIncome,
  pinned: row.pinned,
  colour: row.colour,
  categoryId: row.categoryIds[0] || "",
});

// GET /api/expenses/budgets
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const rows = await prisma.budget.findMany({ where: { userId: auth.userId } });
  return NextResponse.json(rows.map(dto));
}

// PUT /api/expenses/budgets - upsert one budget
export async function PUT(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = budgetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  const name = data.name || (data.categoryId ? `Budget for category` : "Budget");
  const categoryIds = data.categoryIds.length ? data.categoryIds : data.categoryId ? [data.categoryId] : [];

  const existing = await prisma.budget.findFirst({
    where: { userId, name, currency: data.currency },
  });

  const row = existing
    ? await prisma.budget.update({
        where: { id: existing.id },
        data: { amount: data.amount, categoryIds, colour: data.colour, period: data.period },
      })
    : await prisma.budget.create({
        data: {
          userId,
          name,
          amount: data.amount,
          currency: data.currency,
          period: data.period,
          categoryIds,
          isIncome: data.isIncome,
          pinned: data.pinned,
          colour: data.colour,
        },
      });

  await log(userId, "updated", row.id, `Set budget ${name} for ${data.currency} ${data.amount}`);
  return NextResponse.json(dto(row));
}

// DELETE /api/expenses/budgets?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await prisma.budget.delete({ where: { id } });
  await log(userId, "deleted", id, "Removed budget");
  return NextResponse.json({ ok: true });
}
