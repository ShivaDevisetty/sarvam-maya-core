import { prisma } from "@/lib/prisma";

// Who did what, traceable to one of the two admins (Administrator / Admin_Backup), or null for the scheduler.
// Used for every Data & Storage action and account change. Never put secrets in `details`.
export type AuditArea = "data-storage" | "accounts" | "vault";

export async function audit(actorId: string | null, area: AuditArea, action: string, target?: string | null, details?: Record<string, unknown>) {
  await prisma.auditLog.create({ data: { actorId, area, action, target: target ?? null, details: (details ?? undefined) as object | undefined } });
}

// There must always be at least one working admin. Any action that would disable, delete or lock out an account
// asks this first: true when at least one admin is left after removing `removed` of `adminsNow`.
export function leavesAnAdmin(adminsNow: number, removed: number) {
  return adminsNow - removed >= 1;
}
