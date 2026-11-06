import { prisma } from "@/lib/prisma";

// Who did what: the admin, or null for the daily cron.
// Used for every Data & Storage action and account change. Never put secrets in `details`.
export type AuditArea = "data-storage" | "accounts" | "system";

export async function audit(actorId: string | null, area: AuditArea, action: string, target?: string | null, details?: Record<string, unknown>) {
  await prisma.auditLog.create({ data: { actorId, area, action, target: target ?? null, details: (details ?? undefined) as object | undefined } });
}

// When a daily cron last ran ("cron.daily", "cron.recurring": each run leaves a row), or null if never.
export const lastCronRun = async (action: string) =>
  (await prisma.auditLog.findFirst({ where: { action }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }))?.createdAt.toISOString() ?? null;

export { leavesAnAdmin } from "./admins";
