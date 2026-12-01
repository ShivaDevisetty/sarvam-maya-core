import { z } from "./zod";
import { isCategoryIcon } from "./categoryIcons";
import { getCurrencySymbol } from "./currencies";
import { isDateKey } from "./budgetPeriods";

export const TX_TYPES = ["EXPENSE", "INCOME", "TRANSFER"] as const;
export type TxType = (typeof TX_TYPES)[number];
export const CURRENCIES = ["USD", "INR", "CAD", "GBP", "AUD", "MXN"] as const; // the ExpenseCurrency enum
export const ACCOUNT_KINDS = ["DEBIT", "CREDIT", "CASH", "SAVINGS", "INVESTMENT", "LOAN"] as const;
export const FREQUENCIES = ["WEEK", "MONTH", "QUARTER", "YEAR"] as const;

export const CURRENCY_SYMBOL: Record<string, string> = new Proxy(
  { USD: "$", INR: "₹", CAD: "C$", AUD: "A$", MXN: "MX$" } as Record<string, string>, // the dollars told apart, as in the Flutter app,
  {
    get(target, prop: string) {
      if (typeof prop === "string" && prop in target) return target[prop];
      if (typeof prop === "string") return getCurrencySymbol(prop);
      return "$";
    },
  }
);
export const CURRENCY_DECIMALS: Record<string, number> = new Proxy(
  { USD: 2, INR: 0 } as Record<string, number>,
  {
    get(target, prop: string) {
      if (typeof prop === "string" && prop in target) return target[prop];
      if (typeof prop === "string") return prop === "JPY" || prop === "KRW" ? 0 : 2;
      return 2;
    },
  }
);
export const ACCOUNT_KIND_LABEL: Record<(typeof ACCOUNT_KINDS)[number], string> = {
  DEBIT: "Debit", CREDIT: "Credit", CASH: "Cash", SAVINGS: "Savings", INVESTMENT: "Investment", LOAN: "Loan",
};
export const FREQUENCY_LABEL: Record<(typeof FREQUENCIES)[number], string> = {
  WEEK: "Week", MONTH: "Month", QUARTER: "Quarter", YEAR: "Year",
};

// A category picture, an emoji ("emoji:🍕") or an older built-in key (lib/categoryIcons.ts).
const iconField = z.string().trim().max(40).refine(isCategoryIcon, "Unknown icon");

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be a valid date").refine((value) => !Number.isNaN(Date.parse(value)), "must be a valid date");
const oneYearOut = new Date(); oneYearOut.setFullYear(oneYearOut.getFullYear() + 1);

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  kind: z.enum(ACCOUNT_KINDS).default("DEBIT"),
  currency: z.enum(CURRENCIES),
  openingBalance: z.number().finite().max(1e12).min(-1e12).default(0),
  icon: iconField.optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  logoFileId: z.string().trim().min(1).nullable().optional(),
  archived: z.boolean().optional(),
  // Wealth (ADR 0021): count this account live there, in place of the typed record it names (if any).
  includeInWealth: z.boolean().optional(),
  wealthLinkRef: z.string().trim().regex(/^(accounts|cards):[A-Za-z0-9_-]{1,64}$/, "Pick one of your Wealth accounts or cards").nullable().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  group: z.string().trim().min(1, "Group is required").max(60),
  isIncome: z.boolean().default(false),
  icon: iconField.optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

// PATCH bodies: only the fields sent. Zod 4 fills a field's .default() even inside .partial(), so a partial update
// (archive, logo, the Wealth switch, a rename) would reset an account's kind and opening balance, or turn an income
// category into a spending one. These drop the defaults first (wealth.check.ts).
export const accountPatchSchema = accountSchema.extend({ kind: z.enum(ACCOUNT_KINDS), openingBalance: z.number().finite().max(1e12).min(-1e12) }).partial();
export const categoryPatchSchema = categorySchema.extend({ isIncome: z.boolean() }).partial();

// A budget (ADR 0019): a limit for a period over some categories, or over all spending when there are none.
const dateKeySchema = z.string().refine(isDateKey, "Use a real YYYY-MM-DD date");
export const BUDGET_PERIODS = ["WEEKLY", "MONTHLY", "CUSTOM"] as const;
export const budgetSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  categoryIds: z.array(z.string().trim().min(1)).max(30).default([]),
  currency: z.enum(CURRENCIES),
  amount: z.number().finite().positive().max(1e12),
  period: z.enum(BUDGET_PERIODS).default("MONTHLY"),
  startDate: dateKeySchema.nullish(),
  endDate: dateKeySchema.nullish(),
  pinned: z.boolean().default(false),
}).refine((b) => b.period !== "CUSTOM" || (b.startDate && b.endDate && b.startDate <= b.endDate), "A custom budget needs a start and an end date, the start first");

// A savings goal (ADR 0019).
export const goalSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  targetAmount: z.number().finite().positive("Target must be greater than 0").max(1e12),
  startAmount: z.number().finite().min(0).max(1e12).default(0),
  currency: z.enum(CURRENCIES),
  targetDate: dateKeySchema.nullish(),
  accountId: z.string().trim().min(1).nullish(),
  categoryId: z.string().trim().min(1).nullish(),
  icon: iconField.optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const descriptionSchema = z.string().trim().min(1, "Description is required").max(120);
const amountSchema = z.number().finite().positive("Amount must be greater than 0").max(1e12)
  .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, "Amount can have at most 2 decimal places");
const notFarAhead = dateOnly.refine((value) => new Date(value) <= oneYearOut, "Date cannot be more than a year in the future");

export const transactionSchema = z.object({
  type: z.enum(TX_TYPES),
  description: descriptionSchema,
  merchant: z.string().trim().max(80).nullable().optional(),
  categoryId: z.string().trim().min(1).nullable().optional(),
  currency: z.enum(CURRENCIES),
  amount: amountSchema,
  date: notFarAhead,
  accountId: z.string().trim().min(1, "Account is required"),
  toAccountId: z.string().trim().min(1).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(15).default([]),
  notes: z.string().trim().max(500).nullable().optional(),
  isRecurring: z.boolean().default(false),
  frequency: z.enum(FREQUENCIES).nullable().optional(),
  recurringEnds: dateOnly.nullable().optional(),
  // Tracking labels only (lib/regionalPresets.ts); left out of a request, they stay as they are.
  paymentMethod: z.string().trim().max(40).nullable().optional(),
  paymentApp: z.string().trim().max(40).nullable().optional(),
  paymentRef: z.string().trim().max(64).nullable().optional(),
  // Quick Expense's key for this save: the same key saves once (a double tap, a retry after a lost response).
  clientKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Invalid save key").optional(),
})
  .refine((data) => data.type !== "TRANSFER" || Boolean(data.toAccountId), { message: "A transfer needs a destination account", path: ["toAccountId"] })
  .refine((data) => data.type !== "TRANSFER" || !data.categoryId, { message: "A transfer has no category", path: ["categoryId"] })
  .refine((data) => data.type === "TRANSFER" || Boolean(data.categoryId), { message: "Category is required", path: ["categoryId"] })
  .refine((data) => data.type === "TRANSFER" || !data.toAccountId, { message: "Only a transfer has a destination account", path: ["toAccountId"] })
  .refine((data) => data.type !== "TRANSFER" || data.accountId !== data.toAccountId, { message: "Source and destination accounts must differ", path: ["toAccountId"] })
  .refine((data) => !data.isRecurring || Boolean(data.frequency), { message: "A recurring transaction needs a frequency", path: ["frequency"] });

export type TransactionInput = z.infer<typeof transactionSchema>;

// A statement import (/api/expenses/batch): every row goes to one account and needs a category. The limit keeps the
// request far under Vercel's 4.5 MB.
export const MAX_IMPORT_ROWS = 2000;
export const batchSchema = z.object({
  accountId: z.string().trim().min(1, "Account is required"),
  rows: z.array(z.object({
    type: z.enum(["EXPENSE", "INCOME"]),
    description: descriptionSchema,
    amount: amountSchema,
    date: notFarAhead,
    categoryId: z.string().trim().min(1, "Category is required"),
    line: z.number().int().min(0).max(1_000_000).optional(), // the row's place in the file, for the save key
  })).min(1, "Choose at least one row").max(MAX_IMPORT_ROWS),
  // One reading of one file: the same row of it is never added twice, however often the request is sent.
  importKey: z.string().regex(/^[A-Za-z0-9-]{8,40}$/, "Invalid import key").optional(),
}).refine((data) => !data.importKey || (data.rows.every((row) => row.line !== undefined) && new Set(data.rows.map((row) => row.line)).size === data.rows.length), "Every row needs its own line");

// Money always leaves the server as a string (Prisma Decimal never reaches JSON.stringify as an object).
export const money = (value: unknown) => (value === null || value === undefined ? null : String(value));

export type AccountDto = {
  id: string; name: string; kind: string; currency: string; openingBalance: string; icon: string; color: string;
  logoUrl: string | null; sortOrder: number; archived: boolean; includeInWealth: boolean; wealthLinkRef: string | null;
};

export type CategoryDto = { id: string; name: string; group: string; isIncome: boolean; icon: string; color: string; sortOrder: number };
export type BudgetWindowDto = { start: string; end: string; spent: number };
export type BudgetDto = {
  id: string; name: string; categoryIds: string[]; currency: string; amount: string; period: (typeof BUDGET_PERIODS)[number];
  startDate: string | null; endDate: string | null; pinned: boolean;
  current: BudgetWindowDto; history: BudgetWindowDto[]; // history: oldest first, ending with current
};
export type GoalDto = {
  id: string; name: string; targetAmount: string; startAmount: string; currency: string; targetDate: string | null;
  accountId: string | null; categoryId: string | null; icon: string; color: string; saved: number;
};
export type TransactionDto = {
  id: string; type: string; description: string; merchant: string | null; categoryId: string | null;
  currency: string; amount: string; date: string; accountId: string; toAccountId: string | null;
  tags: string[]; notes: string | null; isRecurring: boolean; frequency: string | null; recurringEnds: string | null;
  paymentMethod: string | null; paymentApp: string | null; paymentRefHint: string | null; // the reference, masked (GET /api/expenses/transactions/<id> returns it whole)
  category?: { id: string; name: string; icon: string; color: string } | null;
  account?: { id: string; name: string; icon: string; color: string } | null;
  toAccount?: { id: string; name: string; icon: string; color: string } | null;
};
