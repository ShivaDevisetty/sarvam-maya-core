// Pure logic for user soft quotas (tested via ts-node in quotas.check.ts)

export const USER_QUOTAS = {
  MAX_EXPENSES: 2000,
  MAX_HEALTH_RECORDS: 500,
  MAX_VAULT_ITEMS: 200,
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

