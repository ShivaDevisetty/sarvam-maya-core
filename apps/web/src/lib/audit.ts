import { prisma } from "@/lib/prisma";

// Who did what: the admin, or null for the daily cron.
// Used for every Data & Storage action and account change. Never put secrets in `details`.
export type AuditArea = "data-storage" | "accounts" | "system";

export async function audit(actorId: string | null, area: AuditArea, action: string, target?: string | null, details?: Record<string, unknown>) {
  await prisma.auditLog.create({ data: { actorId, area, action, target: target ?? null, details: (details ?? undefined) as object | undefined } });
}

export { leavesAnAdmin } from "./admins";
