import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { budgetSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, ownsCategory, zodMessage } from "@/lib/expensesServer";

const dto = (row: { id: string; categoryId: string; currency: string; amount: unknown }) => ({ id: row.id, categoryId: row.categoryId, currency: row.currency, amount: String(row.amount) });

// GET /api/expenses/budgets
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const rows = await prisma.expenseBudget.findMany({ where: { userId: auth.userId } });
  return NextResponse.json(rows.map(dto));
}

// PUT /api/expenses/budgets - upsert one (categoryId, currency) limit
export async function PUT(req: NextRequest) {
  const auth = await getExpensesUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = budgetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  if (!(await ownsCategory(userId, data.categoryId))) return bad("That category does not belong to you");

  const row = await prisma.expenseBudget.upsert({
    where: { userId_categoryId_currency: { userId, categoryId: data.categoryId, currency: data.currency } },
    update: { amount: data.amount },
    create: { userId, categoryId: data.categoryId, currency: data.currency, amount: data.amount },
  });
  await log(userId, "updated", row.id, `Set budget for ${data.currency} ${data.amount}`);
  return NextResponse.json(dto(row));
}

// DELETE /api/expenses/budgets?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await prisma.expenseBudget.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await prisma.expenseBudget.delete({ where: { id } });
  await log(userId, "deleted", id, "Removed budget");
  return NextResponse.json({ ok: true });
}
