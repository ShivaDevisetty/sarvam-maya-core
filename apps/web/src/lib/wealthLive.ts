import { prisma } from "@/lib/prisma";
import { accountBalance } from "@/lib/expensesServer";
import { LIVE_KINDS, liveSectionOf } from "@/lib/wealthCore";

// Cashflow accounts counted live in Wealth (ADR 0021). A debit, cash or savings account is liquid cash; a credit account
// is money owed on a card; investment and loan accounts never count live (lib/wealthCore.ts) (its balance is negative in Cashflow, so Wealth counts the opposite). wealthLinkRef names the
// typed Wealth record ("accounts:<id>" or "cards:<id>") the live one replaces.
export type LiveAccount = { id: string; name: string; kind: string; currency: string; balance: number; owed: number; link: string | null; section: "accounts" | "cards" };

export async function liveAccounts(userId: string): Promise<LiveAccount[]> {
  const rows = await prisma.expenseAccount.findMany({ where: { userId, includeInWealth: true, archived: false, kind: { in: [...LIVE_KINDS] } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return Promise.all(rows.map(async (row) => {
    const balance = Math.round((await accountBalance(userId, row)) * 100) / 100;
    const section = liveSectionOf(row.kind) ?? "accounts";
    return { id: row.id, name: row.name, kind: row.kind, currency: row.currency, balance, owed: section === "cards" ? -balance : 0, link: row.wealthLinkRef, section };
  }));
}

// What a live account adds to Wealth: a balance in its section (a card's is what's owed).
export const liveBalance = (a: LiveAccount) => (a.section === "cards" ? a.owed : a.balance);
