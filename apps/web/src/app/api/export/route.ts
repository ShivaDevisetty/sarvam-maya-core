import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = (session.user as any).role;
  if (!isAdmin(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userId = await dataOwnerOf((session.user as any).id);

  try {
    const [
      transactions,
      budgets,
      categories,
      accounts,
      vaultItems,
      bankAccounts,
      creditCards,
      loans,
      subscriptions,
      bills,
      goals,
    ] = await Promise.all([
      prisma.expenseTransaction.findMany({
        where: { userId },
        orderBy: { date: "desc" },
      }),
      prisma.expenseBudget.findMany({
        where: { userId },
        include: { categories: { select: { id: true } } }, // a budget's categories (ADR 0019)
      }),
      prisma.expenseCategory.findMany({
        where: { userId },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.expenseAccount.findMany({
        where: { userId },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.vaultItem.findMany({
        where: { userId },
        select: {
          id: true,
          title: true,
          username: true,
          category: true,
          ciphertext: true,
          iv: true,
          authTag: true,
          favorite: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.bankAccount.findMany({
        where: { userId },
      }),
      prisma.creditCard.findMany({
        where: { userId },
      }),
      prisma.loan.findMany({
        where: { userId },
      }),
      prisma.subscription.findMany({
        where: { userId },
      }),
      prisma.bill.findMany({
        where: { userId },
      }),
      prisma.savingsGoal.findMany({
        where: { userId },
      }),
    ]);

    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      user: {
        id: userId,
        email: session.user.email,
      },
      data: {
        transactions,
        budgets,
        categories,
        accounts,
        vaultItems,
        bankAccounts,
        creditCards,
        loans,
        subscriptions,
        bills,
        goals,
      },
    };

    const filename = `family-backup-${new Date().toISOString().slice(0, 10)}.json`;

    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "Failed to generate backup export" },
      { status: 500 }
    );
  }
}
