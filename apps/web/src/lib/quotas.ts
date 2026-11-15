import { prisma } from "@/lib/prisma";
import { USER_QUOTAS, evaluateBatchQuota, evaluateQuota, type QuotaCheckResult } from "./quotasCore";

export { USER_QUOTAS, evaluateQuota, type QuotaCheckResult };

/**
 * Checks whether a whole statement import fits within the user's expense quota.
 */
export async function checkExpenseBatchQuota(userId: string, adding: number): Promise<QuotaCheckResult> {
  const current = await prisma.expenseTransaction.count({ where: { userId } });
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
 * Checks whether the user can add another subscription, scheduled bill or loan (Budget, ADR 0019).
 */
export async function checkBudgetRecordQuota(userId: string): Promise<QuotaCheckResult> {
  const [subscriptions, bills, loans] = await Promise.all([
    prisma.subscription.count({ where: { userId } }),
    prisma.bill.count({ where: { userId } }),
    prisma.loan.count({ where: { userId } }),
  ]);
  return evaluateQuota(subscriptions + bills + loans, USER_QUOTAS.MAX_BUDGET_RECORDS, "subscriptions, bills and loans");
}

/**
 * Checks whether the user can add another My Journey milestone.
 */
export async function checkJourneyQuota(userId: string): Promise<QuotaCheckResult> {
  const current = await prisma.lifeMilestone.count({ where: { userId } });
  return evaluateQuota(current, USER_QUOTAS.MAX_JOURNEY_MILESTONES, "milestones");
}
