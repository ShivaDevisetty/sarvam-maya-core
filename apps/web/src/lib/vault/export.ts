import { prisma } from "@/lib/prisma";
import { EXPORT_REMINDER_ACTIONS, exportReminderDue } from "./exportReminder";

// Whether this account's monthly export reminder shows: none of its exports or "Not this month" this month
// (lib/vault/exportReminder.ts has the rule and its time zone). One query, newest first.
export async function exportDue(userId: string, now = new Date()) {
  const latest = await prisma.vaultActivity.findFirst({
    where: { userId, action: { in: EXPORT_REMINDER_ACTIONS } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return exportReminderDue(latest?.createdAt ?? null, now);
}
