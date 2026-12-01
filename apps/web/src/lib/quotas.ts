import { prisma } from "@/lib/prisma";
import { USER_QUOTAS, evaluateBatchQuota, evaluateQuota, type QuotaCheckResult } from "./quotasCore";

export { USER_QUOTAS, evaluateQuota, type QuotaCheckResult };

/**
 * Checks whether a whole statement import fits within the user's expense quota.
 */
export async function checkExpenseBatchQuota(userId: string, adding: number, db: Pick<typeof prisma, "expenseTransaction"> = prisma): Promise<QuotaCheckResult> {
  const current = await db.expenseTransaction.count({ where: { userId } });
  return evaluateBatchQuota(current, adding, USER_QUOTAS.MAX_EXPENSES, "expense transactions");
}

/**
 * Checks whether user can create an additional expense transaction.
 */
export async function checkExpenseQuota(userId: string): Promise<QuotaCheckResult> {
  const current = await prisma.expenseTransaction.count({ where: { userId } });
  return evaluateQuota(current, USER_QUOTAS.MAX_EXPENSES, "expense transactions");
}

/**
 * Checks whether user can create an additional health record (weigh-in, scan, or report).
 */
export async function checkHealthQuota(userId: string): Promise<QuotaCheckResult> {
  const [weighIns, dexa, docs] = await Promise.all([
    prisma.bodyMeasurement.count({ where: { userId } }),
    prisma.dexaScan.count({ where: { userId } }),
    prisma.healthDocument.count({ where: { userId } }),
  ]);
  const current = weighIns + dexa + docs;
  return evaluateQuota(current, USER_QUOTAS.MAX_HEALTH_RECORDS, "health logs");
}

/**
 * Checks whether user can store an additional credential or secret in the vault.
 */
export async function checkVaultQuota(userId: string): Promise<QuotaCheckResult> {
  const current = await prisma.vaultItem.count({ where: { userId } });
  return evaluateQuota(current, USER_QUOTAS.MAX_VAULT_ITEMS, "vault items");
}

/**
 * Checks whether the user can add another of Budget's records: a budget, goal, subscription, scheduled bill, loan or
 * owed/lent entry (ADR 0019).
 */
// The same, for several at once (Bill Splitter's owed entries).
export async function checkBudgetRecordBatchQuota(userId: string, adding: number): Promise<QuotaCheckResult> {
  return evaluateBatchQuota(await budgetRecordCount(userId), adding, USER_QUOTAS.MAX_BUDGET_RECORDS, "budgets, goals, subscriptions, bills, loans, loan payments and owed/lent entries");
}

export async function checkBudgetRecordQuota(userId: string): Promise<QuotaCheckResult> {
  return evaluateQuota(await budgetRecordCount(userId), USER_QUOTAS.MAX_BUDGET_RECORDS, "budgets, goals, subscriptions, bills, loans, loan payments and owed/lent entries");
}

// Budget's records, the ones MAX_BUDGET_RECORDS limits.
export async function budgetRecordCount(userId: string) {
  const counts = await Promise.all([
    prisma.expenseBudget.count({ where: { userId } }),
    prisma.savingsGoal.count({ where: { userId } }),
    prisma.subscription.count({ where: { userId } }),
    prisma.bill.count({ where: { userId } }),
    prisma.loan.count({ where: { userId } }),
    prisma.cashflowEntry.count({ where: { userId } }),
    prisma.loanPayment.count({ where: { loan: { userId } } }), // ADR 0020
  ]);
  return counts.reduce((sum, n) => sum + n, 0);
}

/**
 * Checks whether Budget's sample data fits: all of it or none (ADR 0019 release 3).
 */
export async function checkSampleQuota(userId: string, adding: { transactions: number; budgetRecords: number }): Promise<QuotaCheckResult> {
  const [transactions, records] = await Promise.all([prisma.expenseTransaction.count({ where: { userId } }), budgetRecordCount(userId)]);
  const forTransactions = evaluateBatchQuota(transactions, adding.transactions, USER_QUOTAS.MAX_EXPENSES, "expense transactions");
  if (!forTransactions.allowed) return forTransactions;
  return evaluateBatchQuota(records, adding.budgetRecords, USER_QUOTAS.MAX_BUDGET_RECORDS, "budgets, goals, subscriptions, bills, loans, loan payments and owed/lent entries");
}

/**
 * Checks whether the user can add another My Journey milestone.
 */
export async function checkJourneyQuota(userId: string): Promise<QuotaCheckResult> {
  const current = await prisma.lifeMilestone.count({ where: { userId } });
  return evaluateQuota(current, USER_QUOTAS.MAX_JOURNEY_MILESTONES, "milestones");
}
