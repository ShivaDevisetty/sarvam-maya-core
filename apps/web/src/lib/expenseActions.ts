"use server";

import { prisma } from "@/lib/prisma";
import { getExpensesUser, log, transactionDto } from "@/lib/expensesServer";
import { revalidatePath } from "next/cache";

export interface QuickExpensePayload {
  amount: number;
  currency?: string;
  categoryName?: string;
  merchant?: string;
  dateYmd?: string;
  notes?: string;
  accountId?: string;
}

/**
 * Server Action to persist a parsed expense record directly using Prisma.
 * Verifies session, ownership, resolves account & category, and revalidates paths.
 */
export async function saveQuickExpenseAction(payload: QuickExpensePayload) {
  const auth = await getExpensesUser();
  if (auth.error) {
    return { success: false, error: "Unauthorized: Please sign in." };
  }
  const userId = auth.userId!;

  if (!payload.amount || payload.amount <= 0) {
    return { success: false, error: "Valid expense amount is required." };
  }

  // 1. Resolve Account (primary or first active account)
  let accountId = payload.accountId;
  if (!accountId) {
    const acc = await prisma.expenseAccount.findFirst({
      where: { userId, archived: false },
      orderBy: { sortOrder: "asc" },
    });
    if (!acc) {
      return { success: false, error: "No active expense account found. Please create an account in Spending first." };
    }
    accountId = acc.id;
  }

  // 2. Resolve Category (match Cashew category name or fallback)
  let categoryId: string | null = null;
  if (payload.categoryName) {
    const cat = await prisma.expenseCategory.findFirst({
      where: {
        userId,
        isIncome: false,
        name: { contains: payload.categoryName, mode: "insensitive" },
      },
    });
    if (cat) {
      categoryId = cat.id;
    }
  }

  if (!categoryId) {
    const defaultCat = await prisma.expenseCategory.findFirst({
      where: { userId, isIncome: false },
      orderBy: { sortOrder: "asc" },
    });
    categoryId = defaultCat?.id || null;
  }

  const currency = (payload.currency === "INR" ? "INR" : "USD") as "USD" | "INR";
  const dateStr = payload.dateYmd || new Date().toISOString().slice(0, 10);
  const merchant = payload.merchant?.trim() || null;
  const description = merchant
    ? `${merchant}${payload.categoryName ? ` (${payload.categoryName})` : ""}`
    : payload.categoryName || "Quick Expense";

  try {
    const row = await prisma.expenseTransaction.create({
      data: {
        userId,
        type: "EXPENSE",
        description,
        merchant,
        categoryId,
        currency,
        amount: payload.amount,
        date: new Date(`${dateStr}T00:00:00.000Z`),
        accountId,
        tags: ["quick-entry"],
        notes: payload.notes || "Logged via Cashew Quick-Entry",
      },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true } },
        account: { select: { id: true, name: true, icon: true, color: true } },
      },
    });

    await log(userId, "created", row.id, `Added quick expense ${row.description}`);
    revalidatePath("/expenses");
    revalidatePath("/budget");
    revalidatePath("/dashboard");

    return { success: true, data: transactionDto(row) };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to persist expense";
    return { success: false, error: message };
  }
}

