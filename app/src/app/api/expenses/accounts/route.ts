import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountSchema } from "@/lib/expensesTypes";
import { accountDto, bad, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";

async function withLogo(row: any) {
  const file = row.logoFileId ? await prisma.fileRecord.findFirst({ where: { id: row.logoFileId, deletedAt: null }, select: { id: true } }) : null;
  return accountDto(row, file ? `/api/files/${file.id}` : null);
}

// GET /api/expenses/accounts - every account, active first, sortOrder then name
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const rows = await prisma.expenseAccount.findMany({ where: { userId: auth.userId }, orderBy: [{ archived: "asc" }, { sortOrder: "asc" }, { name: "asc" }] });
  return NextResponse.json(await Promise.all(rows.map(withLogo)));
}

// POST /api/expenses/accounts - icon/color auto-assigned from the name when not given
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = accountSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  if (data.logoFileId) {
    const owns = await prisma.fileRecord.findFirst({ where: { id: data.logoFileId, userId, deletedAt: null }, select: { id: true } });
    if (!owns) return bad("That uploaded file does not belong to you");
  }

  const { icon, color } = iconColorFor(data.name, data.icon, data.color);
  const row = await prisma.expenseAccount.create({ data: { userId, name: data.name, kind: data.kind, currency: data.currency, openingBalance: data.openingBalance, icon, color, logoFileId: data.logoFileId ?? null } })
    .catch((error: any) => (error?.code === "P2002" ? null : Promise.reject(error)));
  if (!row) return bad("You already have an account with that name", 409);

  await log(userId, "created", row.id, `Added account ${row.name}`);
  return NextResponse.json(await withLogo(row), { status: 201 });
}
