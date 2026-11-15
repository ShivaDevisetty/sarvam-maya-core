// Pure logic for user soft quotas (tested via ts-node in quotas.check.ts)

export const USER_QUOTAS = {
  MAX_EXPENSES: 2000,
  MAX_HEALTH_RECORDS: 500,
  MAX_VAULT_ITEMS: 200,
  MAX_JOURNEY_MILESTONES: 500,
  MAX_BUDGET_RECORDS: 500, // budgets, goals, subscriptions, scheduled bills, loans, loan payments and owed/lent entries together (ADR 0019, 0020)
} as const;

export type QuotaCheckResult =
  | { allowed: true; current: number; max: number }
  | { allowed: false; current: number; max: number; error: string };

// A batch is all or nothing, so it has to fit whole.
export function evaluateBatchQuota(current: number, adding: number, max: number, resourceName: string): QuotaCheckResult {
  if (current + adding <= max) return { allowed: true, current, max };
  const left = Math.max(0, max - current);
  return { allowed: false, current, max, error: `Soft quota: only ${left.toLocaleString()} more ${resourceName} fit, and this import has ${adding.toLocaleString()}. Nothing was added.` };
}

// Files a member may keep (the Trash not counted). Their bytes are in their own Drive (ADR 0011), but every file is a
// row in Neon, so this keeps the free 0.5 GiB safe. The admin has no limit.
export const MEMBER_FILE_LIMIT = 500;
export const MEMBER_FILE_QUOTA_EXCEEDED = "MEMBER_FILE_QUOTA_EXCEEDED";
export const MEMBER_FILE_QUOTA_MESSAGE = `Member storage quota reached (${MEMBER_FILE_LIMIT} files max). Delete existing files to upload more.`;
export const memberFilesFull = (role: string, current: number, adding: number) => role === "MEMBER" && current + adding > MEMBER_FILE_LIMIT;

export function evaluateQuota(current: number, max: number, resourceName: string): QuotaCheckResult {
  if (current >= max) {
    return {
      allowed: false,
      current,
      max,
      error: `Soft quota reached: Maximum ${max.toLocaleString()} ${resourceName} per user reached. Please export or archive older records.`,
    };
  }
  return { allowed: true, current, max };
}

