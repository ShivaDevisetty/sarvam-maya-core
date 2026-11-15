import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/expensesTypes";
import { bad, categoryDto, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/expenses/categories/<id>
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseCategory.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const parsed = categorySchema.partial().safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;
  const iconColor = data.name || data.icon || data.color ? iconColorFor(data.name ?? existing.name, data.icon ?? existing.icon, data.color ?? existing.color) : undefined;

  const row = await prisma.expenseCategory.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.group !== undefined ? { group: data.group } : {}),
      ...(data.isIncome !== undefined ? { isIncome: data.isIncome } : {}),
      ...(iconColor ?? {}),
    },
  }).catch((error: any) => (error?.code === "P2002" ? null : Promise.reject(error)));
  if (!row) return bad("You already have a category with that name", 409);

  await log(userId, "updated", row.id, `Updated category ${row.name}`);
  return NextResponse.json(categoryDto(row));
}

// DELETE /api/expenses/categories/<id> - orphans (not deletes) affected transactions, drops its budgets
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseCategory.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const [orphaned] = await prisma.$transaction([
    prisma.expenseTransaction.updateMany({ where: { userId, categoryId: id }, data: { categoryId: null } }),
    // A budget whose only category this is goes too (with none left it would cover all spending); a budget with
    // other categories just loses this one when the category row is deleted (the join rows cascade).
    prisma.expenseBudget.deleteMany({ where: { userId, categories: { some: { id }, every: { id } } } }),
    prisma.expenseCategory.delete({ where: { id } }),
  ]);

  await log(userId, "deleted", id, `Deleted category ${existing.name}`);
  return NextResponse.json({ ok: true, orphanedTransactions: orphaned.count });
}
