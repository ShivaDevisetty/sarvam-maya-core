import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/expensesTypes";
import { bad, categoryDto, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";

// GET /api/expenses/categories
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const rows = await prisma.expenseCategory.findMany({ where: { userId: auth.userId }, orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { name: "asc" }] });
  return NextResponse.json(rows.map(categoryDto));
}

// POST /api/expenses/categories - icon/color auto-assigned from the name when not given
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = categorySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;
  const { icon, color } = iconColorFor(data.name, data.icon, data.color);

  const row = await prisma.expenseCategory.create({ data: { userId, name: data.name, group: data.group, isIncome: data.isIncome, icon, color } })
    .catch((error: any) => (error?.code === "P2002" ? null : Promise.reject(error)));
  if (!row) return bad("You already have a category with that name", 409);

  await log(userId, "created", row.id, `Added category ${row.name}`);
  return NextResponse.json(categoryDto(row), { status: 201 });
}
