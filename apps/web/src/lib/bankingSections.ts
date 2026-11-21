// One config drives the Banking (and Fitness) forms, lists and server-side validation for every section.
// Pure data and small pure helpers only: imported by both the browser and the API routes.
import { formatAmount, HIDDEN_AMOUNT } from "@/lib/display";
import { currentDisplay, inViewCurrency } from "@/lib/displayState";

export type SectionKey = "accounts" | "cards" | "loans" | "investments" | "cash" | "transactions" | "cashflow";

export type FieldKind =
  | "text" | "longtext" | "url" | "last4" | "currency" | "money" | "percent" | "day" | "date"
  | "select" | "expiry" | "secret" | "accountRef" | "number";

export type Option = { value: string; label: string };

export type Field = {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly Option[];
  default?: string;
  negative?: boolean; // money may be below zero (overdrawn account, credit balance)
  placeholder?: string;
  hint?: string;
  unit?: string; // number: shown after the value, e.g. "kg"
  int?: boolean; // number: whole numbers only
  max?: number; // number: upper bound (default 1e6)
};

export type Row = Record<string, any> & { id: string; currency?: string };
export type Tile = { label: string; value: string; sublabel?: string; sparkline?: number[]; amount?: { value: number; currency: string } };

export type SectionConfig<K extends string = SectionKey> = {
  key: K;
  label: string;
  singular: string;
  fields: Field[];
  title: (row: Row) => string;
  subtitle: (row: Row) => string;
  amountKey: string; // the headline number on each card
  amountLabel: string;
  filterKey?: string; // select field used for the filter pills
  formatAmount?: (row: Row) => string; // headline number when it is not money
  defaultDocType: string;
  layout: "cards" | "rows";
  orderBy: Record<string, "asc" | "desc">;
  derived?: (row: Row) => { label: string; value: string }[];
  summary: (rows: Row[]) => Tile[];
};

const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));
const currency: Field = { key: "currency", label: "Currency (3 letters)", kind: "currency", required: true, default: "USD", placeholder: "USD" };
const notes: Field = { key: "notes", label: "Notes", kind: "longtext" };
const last4: Field = { key: "last4", label: "Last 4 digits", kind: "last4", placeholder: "1234" };

// An amount in its own currency, in the account's number format (Settings > Preferences > Formatting). `short` lets a
// headline total show as 12.3K when Short numbers is on.
export function formatMoney(value: number, from = "USD", opts: { short?: boolean } = {}) {
  const { amount, currency: code } = inViewCurrency(value, from);
  try {
    const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: code });
    const symbol = currency.formatToParts(0).find((part) => part.type === "currency")?.value ?? code;
    return formatAmount(amount, symbol, currentDisplay(), { currency: code, decimals: currency.resolvedOptions().maximumFractionDigits, ...opts });
  } catch {
    // A currency code Intl doesn't know: still plain, and still hidden when amounts are hidden.
    return `${code} ${currentDisplay().hideAmounts ? HIDDEN_AMOUNT : amount.toFixed(2)}`;
  }
}

// Totals stay grouped by currency, never added across currencies.
function sumByCurrency(rows: Row[], pick: (row: Row) => number | null) {
  const totals = new Map<string, { total: number; count: number }>();
  for (const row of rows) {
    const value = pick(row);
    if (value === null || !row.currency) continue;
    const entry = totals.get(row.currency) ?? { total: 0, count: 0 };
    entry.total += value;
    entry.count += 1;
    totals.set(row.currency, entry);
  }
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const num = (value: unknown) => (typeof value === "number" ? value : null);

function monthsUntil(isoDate: string) {
  const end = new Date(isoDate);
  const now = new Date();
  return (end.getUTCFullYear() - now.getUTCFullYear()) * 12 + (end.getUTCMonth() - now.getUTCMonth());
}

export const TRANSACTION_IN = ["income", "refund", "deposit"];
export const TRANSACTION_OUT = ["expense", "withdrawal"];

// How a rate is quoted, and what unpaid interest does (ADR 0020).
const INTEREST_OPTIONS = opts([["NONE", "No interest"], ["IN_MONTHLY", "% a month (Indian vaddi)"], ["US_APR", "% a year (APR, p.a.)"], ["UK_AER", "% AER (UK)"], ["UK_APR", "% APR (UK)"]]);
const ROLLOVER_OPTIONS = opts([["SIMPLE", "Simple: carries over, earns nothing"], ["COMPOUND", "Compound: joins the principal"]]);

export const SECTIONS: { [K in SectionKey]: SectionConfig<K> } = {
  accounts: {
    key: "accounts", label: "Bank Accounts", singular: "account",
    title: (r) => r.accountName, subtitle: (r) => [r.institution, r.last4 && `••${r.last4}`].filter(Boolean).join(" · "),
    amountKey: "currentBalance", amountLabel: "Balance", filterKey: "accountType", defaultDocType: "bank_statement", layout: "cards",
    orderBy: { accountName: "asc" },
    fields: [
      { key: "institution", label: "Bank name", kind: "text", required: true, placeholder: "Chase" },
      { key: "accountName", label: "Account nickname", kind: "text", required: true, placeholder: "Everyday checking" },
      { key: "accountType", label: "Account type", kind: "select", required: true, default: "checking", options: opts([["checking", "Checking"], ["savings", "Savings"], ["money_market", "Money Market"], ["cd", "CD"], ["cash_management", "Cash account"]]) },
      last4, currency,
      { key: "currentBalance", label: "Current balance", kind: "money", required: true, negative: true },
      { key: "apy", label: "APY / interest rate (%)", kind: "percent" },
      { key: "openedDate", label: "Opened date", kind: "date" },
      { key: "website", label: "Bank website", kind: "url", placeholder: "https://" },
      { key: "customerService", label: "Customer service", kind: "text", placeholder: "Phone or email" },
      { key: "accountNumber", label: "Account number", kind: "secret" },
      { key: "routingNumber", label: "Routing number", kind: "secret" },
      notes,
    ],
    summary: (rows) => sumByCurrency(rows, (r) => num(r.currentBalance)).map(([code, { total, count }]) => ({ label: `Total ${code}`, value: formatMoney(total, code), amount: { value: total, currency: code }, sublabel: plural(count, "account") })),
  },

  cards: {
    key: "cards", label: "Credit Cards", singular: "card",
    title: (r) => r.cardName, subtitle: (r) => [r.issuer, r.last4 && `••${r.last4}`].filter(Boolean).join(" · "),
    amountKey: "currentBalance", amountLabel: "Balance owed", filterKey: "autopay", defaultDocType: "credit_card_statement", layout: "cards",
    orderBy: { cardName: "asc" },
    fields: [
      { key: "cardName", label: "Card name", kind: "text", required: true, placeholder: "Sapphire Preferred" },
      { key: "issuer", label: "Bank / issuer", kind: "text", placeholder: "Chase" },
      last4, currency,
      { key: "creditLimit", label: "Credit limit", kind: "money" },
      { key: "currentBalance", label: "Current balance", kind: "money", required: true, negative: true },
      { key: "apr", label: "APR (%)", kind: "percent" },
      { key: "expiration", label: "Card expiration", kind: "expiry", placeholder: "MM/YY" },
      { key: "annualFee", label: "Annual fee", kind: "money" },
      { key: "rewardsType", label: "Rewards type", kind: "text", placeholder: "Cashback, points, miles" },
      { key: "autopay", label: "Autopay", kind: "select", default: "off", options: opts([["off", "Off"], ["minimum", "Minimum due"], ["statement", "Statement balance"], ["full", "Full balance"]]) },
      { key: "statementDay", label: "Statement day of month", kind: "day" },
      { key: "paymentDueDay", label: "Payment due day of month", kind: "day" },
      { key: "accountNumber", label: "Account number", kind: "secret" },
      notes,
    ],
    derived: (r) => {
      if (typeof r.creditLimit !== "number" || !r.currency) return [];
      const available = r.creditLimit - r.currentBalance;
      const used = r.creditLimit > 0 ? Math.round((r.currentBalance / r.creditLimit) * 100) : 0;
      return [{ label: "Available credit", value: formatMoney(available, r.currency) }, { label: "Utilization", value: `${used}%` }];
    },
    summary: (rows) => sumByCurrency(rows, (r) => num(r.currentBalance)).map(([code, { total, count }]) => {
      const limit = rows.filter((r) => r.currency === code).reduce((sum, r) => sum + (num(r.creditLimit) ?? 0), 0);
      return { label: `Owed ${code}`, value: formatMoney(total, code), amount: { value: total, currency: code }, sublabel: limit > 0 ? `${plural(count, "card")} · ${Math.round((total / limit) * 100)}% of ${formatMoney(limit, code)} limit` : plural(count, "card") };
    }),
  },

  loans: {
    key: "loans", label: "Loans", singular: "loan",
    title: (r) => r.lender, subtitle: (r) => String(r.loanType ?? "").replace(/_/g, " "),
    amountKey: "currentBalance", amountLabel: "Remaining balance", filterKey: "loanType", defaultDocType: "loan_agreement", layout: "cards",
    orderBy: { lender: "asc" },
    fields: [
      { key: "lender", label: "Lender", kind: "text", required: true, placeholder: "Wells Fargo" },
      { key: "loanType", label: "Loan type", kind: "select", required: true, default: "personal", options: opts([["mortgage", "Mortgage"], ["auto", "Auto"], ["personal", "Personal"], ["student", "Student"], ["home_equity", "Home equity"], ["other", "Other"]]) },
      currency,
      { key: "originalAmount", label: "Original amount", kind: "money" },
      { key: "currentBalance", label: "Current / remaining balance", kind: "money", required: true },
      { key: "interestRate", label: "Interest rate (%)", kind: "percent" },
      { key: "monthlyPayment", label: "Monthly payment", kind: "money" },
      { key: "startDate", label: "Start date", kind: "date" },
      { key: "endDate", label: "End date", kind: "date" },
      { key: "loanNumber", label: "Loan number", kind: "secret" },
      notes,
      { key: "interestStyle", label: "Rate quoted as", kind: "select", required: true, default: "NONE", options: INTEREST_OPTIONS },
      { key: "interestRollover", label: "A missed EMI's interest", kind: "select", required: true, default: "SIMPLE", options: ROLLOVER_OPTIONS },
    ],
    derived: (r) => {
      const out: { label: string; value: string }[] = [];
      if (typeof r.endDate === "string") {
        const months = monthsUntil(r.endDate);
        out.push({ label: "Remaining term", value: months <= 0 ? "Ended" : `${Math.floor(months / 12)}y ${months % 12}m` });
      }
      if (typeof r.originalAmount === "number" && r.originalAmount > 0) out.push({ label: "Paid off", value: `${Math.max(0, Math.min(100, Math.round((1 - r.currentBalance / r.originalAmount) * 100)))}%` });
      return out;
    },
    summary: (rows) => sumByCurrency(rows, (r) => num(r.currentBalance)).map(([code, { total, count }]) => {
      const monthly = rows.filter((r) => r.currency === code).reduce((sum, r) => sum + (num(r.monthlyPayment) ?? 0), 0);
      return { label: `Owed ${code}`, value: formatMoney(total, code), amount: { value: total, currency: code }, sublabel: `${plural(count, "loan")}${monthly > 0 ? ` · ${formatMoney(monthly, code)}/month` : ""}` };
    }),
  },

  investments: {
    key: "investments", label: "Investments", singular: "investment account",
    title: (r) => r.accountName || r.institution, subtitle: (r) => [r.institution, r.last4 && `••${r.last4}`].filter(Boolean).join(" · "),
    amountKey: "currentValue", amountLabel: "Current value", filterKey: "accountType", defaultDocType: "investment_statement", layout: "cards",
    orderBy: { institution: "asc" },
    fields: [
      { key: "institution", label: "Institution", kind: "text", required: true, placeholder: "Fidelity" },
      { key: "accountType", label: "Account type", kind: "select", required: true, default: "brokerage", options: opts([["brokerage", "Brokerage"], ["401k", "401(k)"], ["ira", "IRA"], ["roth_ira", "Roth IRA"], ["hsa", "HSA"], ["other", "Other"]]) },
      { key: "accountName", label: "Account nickname", kind: "text" },
      last4, currency,
      { key: "currentValue", label: "Current value", kind: "money", required: true },
      { key: "contributions", label: "Contributions", kind: "money", hint: "Total you have put in" },
      { key: "costBasis", label: "Cost basis", kind: "money" },
      { key: "beneficiary", label: "Beneficiary", kind: "text" },
      notes,
    ],
    derived: (r) => (typeof r.costBasis === "number" && r.costBasis > 0 && r.currency
      ? [{ label: "Gain / loss", value: formatMoney(r.currentValue - r.costBasis, r.currency) }]
      : []),
    summary: (rows) => sumByCurrency(rows, (r) => num(r.currentValue)).map(([code, { total, count }]) => ({ label: `Value ${code}`, value: formatMoney(total, code), amount: { value: total, currency: code }, sublabel: plural(count, "account") })),
  },

  cash: {
    key: "cash", label: "Cash", singular: "cash entry",
    title: (r) => r.name, subtitle: (r) => r.location ?? "",
    amountKey: "amount", amountLabel: "Amount", filterKey: "holdingType", defaultDocType: "other", layout: "cards",
    orderBy: { name: "asc" },
    fields: [
      { key: "name", label: "Name", kind: "text", required: true, placeholder: "Home safe" },
      { key: "holdingType", label: "Type", kind: "select", required: true, default: "physical_cash", options: opts([["physical_cash", "Physical cash"], ["wallet", "Wallet"], ["foreign_currency", "Foreign currency"], ["cash_at_home", "Cash kept at home"], ["other", "Other offline money"]]) },
      currency,
      { key: "amount", label: "Amount", kind: "money", required: true },
      { key: "location", label: "Where it is kept", kind: "text" },
      notes,
    ],
    summary: (rows) => sumByCurrency(rows, (r) => num(r.amount)).map(([code, { total, count }]) => ({ label: `Cash ${code}`, value: formatMoney(total, code), sublabel: plural(count, "entry").replace("entrys", "entries") })),
  },

  transactions: {
    key: "transactions", label: "Transactions", singular: "transaction",
    title: (r) => r.merchant || r.category, subtitle: (r) => [r.category, String(r.date ?? "").slice(0, 10)].filter(Boolean).join(" · "),
    amountKey: "amount", amountLabel: "Amount", filterKey: "type", defaultDocType: "receipt", layout: "rows",
    orderBy: { date: "desc" },
    fields: [
      { key: "type", label: "Type", kind: "select", required: true, default: "expense", options: opts([["income", "Income"], ["expense", "Expense"], ["transfer", "Transfer"], ["refund", "Refund"], ["deposit", "Deposit"], ["withdrawal", "Withdrawal"]]) },
      { key: "date", label: "Date", kind: "date", required: true },
      { key: "amount", label: "Amount", kind: "money", required: true },
      currency,
      { key: "merchant", label: "Merchant", kind: "text" },
      { key: "category", label: "Category", kind: "text", default: "Uncategorized", placeholder: "Groceries" },
      { key: "accountRef", label: "Account", kind: "accountRef" },
      { key: "note", label: "Notes", kind: "longtext" },
    ],
    summary: (rows) => sumByCurrency(rows, (r) => (TRANSACTION_IN.includes(r.type) ? r.amount : TRANSACTION_OUT.includes(r.type) ? -r.amount : null)).map(([code, { total }]) => {
      const inflow = rows.filter((r) => r.currency === code && TRANSACTION_IN.includes(r.type)).reduce((sum, r) => sum + r.amount, 0);
      const outflow = rows.filter((r) => r.currency === code && TRANSACTION_OUT.includes(r.type)).reduce((sum, r) => sum + r.amount, 0);
      return { label: `Net ${code}`, value: formatMoney(total, code), amount: { value: total, currency: code }, sublabel: `In ${formatMoney(inflow, code)} · Out ${formatMoney(outflow, code)}` };
    }),
  },

  // Money owed between the user and other people. Rendered by CashflowView, not SectionView; the config still
  // drives validation in the generic route. Payments live in their own table (see the payments routes).
  cashflow: {
    key: "cashflow", label: "Owed & Lent", singular: "entry",
    title: (r) => r.person, subtitle: (r) => r.description ?? "",
    amountKey: "amount", amountLabel: "Amount", filterKey: "direction", defaultDocType: "other", layout: "cards",
    orderBy: { createdAt: "desc" },
    fields: [
      { key: "direction", label: "Direction", kind: "select", required: true, default: "RECEIVABLE", options: opts([["RECEIVABLE", "Owed to me"], ["PAYABLE", "I owe"]]) },
      { key: "person", label: "Person", kind: "text", required: true, placeholder: "Who owes, or who is owed" },
      { key: "description", label: "What it was for", kind: "text" },
      { key: "amount", label: "Full amount", kind: "money", required: true },
      { key: "currency", label: "Currency", kind: "select", required: true, default: "USD", options: opts([["USD", "$ USD"], ["INR", "₹ INR"]]) },
      { key: "dueDate", label: "Due date", kind: "date" },
      notes,
      // Interest and instalments (ADR 0020, lib/interestSchedule.ts)
      { key: "startDate", label: "Lent or borrowed on", kind: "date" },
      { key: "interestStyle", label: "Interest", kind: "select", required: true, default: "NONE", options: INTEREST_OPTIONS },
      { key: "interestRate", label: "Interest rate (%)", kind: "number", max: 999.999 },
      { key: "interestRollover", label: "Unpaid interest", kind: "select", required: true, default: "SIMPLE", options: ROLLOVER_OPTIONS },
      { key: "monthlyDue", label: "Instalment a month", kind: "money" },
    ],
    summary: () => [],
  },
};

export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];
// Sections a transaction or document can point at (everything except transactions).
export const ACCOUNT_SECTIONS: SectionKey[] = ["accounts", "cards", "loans", "investments", "cash"];

export const DOC_TYPES: Option[] = opts([
  ["bank_statement", "Bank statement"], ["credit_card_statement", "Credit card statement"], ["loan_agreement", "Loan agreement"],
  ["investment_statement", "Investment statement"], ["tax_document", "Tax document"], ["account_opening", "Account-opening document"],
  ["receipt", "Receipt"], ["other", "Other"],
]);

export type DocumentDto = { id: string; docType: string; title: string; docDate: string | null; ownerRef: string | null; fileName: string; sizeBytes: number; mimeType: string; notes: string | null; createdAt: string };

// ---- Balance snapshots (monthly history for the net-worth line) ----
export const SNAPSHOT_SECTIONS = ["accounts", "cards", "loans", "investments", "cash"] as const;
export type SnapshotSection = (typeof SNAPSHOT_SECTIONS)[number];
export const BALANCE_KEY: Record<SnapshotSection, string> = { accounts: "currentBalance", cards: "currentBalance", loans: "currentBalance", investments: "currentValue", cash: "amount" };
// Cards and loans are liabilities; everything else counts as an asset.
export const LIABILITY_SECTIONS: readonly SnapshotSection[] = ["cards", "loans"];

// ---- Cashflow status, derived at read time and never stored ----
export type CashflowStatus = "SETTLED" | "OVERDUE" | "PARTIAL" | "DUE_SOON" | "OPEN";
export const CASHFLOW_URGENCY: Record<CashflowStatus, number> = { OVERDUE: 0, DUE_SOON: 1, PARTIAL: 2, OPEN: 3, SETTLED: 4 };

// today is YYYY-MM-DD. Priority: settled, overdue, partial, due within 7 days, open.
export function cashflowState(amount: number, payments: { amount: number }[], dueDate: string | null, today: string) {
  const settled = Math.round(payments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
  const outstanding = Math.max(0, Math.round((amount - settled) * 100) / 100);
  const days = dueDate ? Math.round((Date.parse(dueDate.slice(0, 10)) - Date.parse(today)) / 86400000) : null;
  const status: CashflowStatus = outstanding === 0 ? "SETTLED"
    : days !== null && days < 0 ? "OVERDUE"
    : settled > 0 ? "PARTIAL"
    : days !== null && days <= 7 ? "DUE_SOON"
    : "OPEN";
  return { settled, outstanding, status, days };
}

