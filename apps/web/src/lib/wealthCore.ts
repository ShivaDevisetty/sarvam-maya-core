// Cashflow ↔ Wealth rules (ADR 0021), kept free of `@/` imports so wealth.check.ts can run them under plain ts-node.

// Which Wealth section a Cashflow account counts in live: bank, cash and savings accounts are liquid cash, a credit
// account is money owed on a card. Investment and loan accounts stay typed in Wealth (they'd count as cash otherwise).
export function liveSectionOf(kind: string): "accounts" | "cards" | null {
  if (kind === "CREDIT") return "cards";
  return kind === "DEBIT" || kind === "CASH" || kind === "SAVINGS" ? "accounts" : null;
}
export const LIVE_KINDS = ["DEBIT", "CASH", "SAVINGS", "CREDIT"] as const;

// Wealth's old transactions: these types were money in; every other (expense, withdrawal, transfer) was money out.
export const isMoneyIn = (type: string) => type === "income" || type === "deposit" || type === "refund";
export const MOVE_CURRENCIES = ["USD", "INR"] as const;
export const movable = (currency: string) => (MOVE_CURRENCIES as readonly string[]).includes(currency);

// A name for a new Cashflow category that no existing one has (names are unique per account; compared here ignoring
// case, which is stricter): the old name, else "Name (in)" / "Name (out)", then "(in 2)", "(in 3)", all within 60 characters.
export function uniqueCategoryName(name: string, income: boolean, taken: string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  const base = name.trim().slice(0, 60) || "Uncategorized";
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 1; ; i++) {
    const tag = ` (${income ? "in" : "out"}${i > 1 ? ` ${i}` : ""})`;
    const candidate = base.slice(0, 60 - tag.length) + tag;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

// Whether a Cashflow account may stand in for a typed Wealth record: the same section (a card for a credit account)
// and the same currency.
export function linkFits(ref: string, kind: string, currency: string, targetCurrency: string | null | undefined): boolean {
  const section = ref.split(":")[0];
  return targetCurrency != null && liveSectionOf(kind) === section && targetCurrency === currency;
}
