import { prisma } from "@/lib/prisma";

// Start of the current month (UTC); exports are due once per month.
export function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function lastExport() {
  return prisma.vaultActivity.findFirst({
    where: { action: "monthly-export" },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true } } },
  });
}

export const exportDue = async () =>
  ((await lastExport())?.createdAt ?? new Date(0)) < monthStart();

export const exportName = (now = new Date()) =>
  `vault-export-${now.toISOString().slice(0, 10)}.json`;
