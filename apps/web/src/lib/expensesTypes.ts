import { z } from "zod";
import { isCategoryIcon } from "./cashewIcons";

export const TX_TYPES = ["EXPENSE", "INCOME", "TRANSFER"] as const;
export type TxType = (typeof TX_TYPES)[number];
export const CURRENCIES = ["USD", "INR"] as const;
export const ACCOUNT_KINDS = ["DEBIT", "CREDIT", "CASH", "SAVINGS", "INVESTMENT", "LOAN"] as const;
export const FREQUENCIES = ["WEEK", "MONTH", "QUARTER", "YEAR"] as const;

export const CURRENCY_SYMBOL: Record<(typeof CURRENCIES)[number], string> = { USD: "$", INR: "₹" };
export const CURRENCY_DECIMALS: Record<(typeof CURRENCIES)[number], number> = { USD: 2, INR: 0 };
export const ACCOUNT_KIND_LABEL: Record<(typeof ACCOUNT_KINDS)[number], string> = {
  DEBIT: "Debit", CREDIT: "Credit", CASH: "Cash", SAVINGS: "Savings", INVESTMENT: "Investment", LOAN: "Loan",
};
export const FREQUENCY_LABEL: Record<(typeof FREQUENCIES)[number], string> = {
  WEEK: "Week", MONTH: "Month", QUARTER: "Quarter", YEAR: "Year",
};

// A Cashew picture, an emoji ("emoji:🍕") or an older built-in key (lib/cashewIcons.ts).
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
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  group: z.string().trim().min(1, "Group is required").max(60),
  isIncome: z.boolean().default(false),
  icon: iconField.optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const budgetSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  categoryId: z.string().trim().min(1).optional(),
  currency: z.string().trim().min(1).max(6),
  amount: z.number().finite().positive().max(1e12),
  period: z.string().default("monthly"),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  categoryIds: z.array(z.string()).default([]),
  isIncome: z.boolean().default(false),
  pinned: z.boolean().default(false),
  colour: z.string().default("#5b6b7f"),
  reoccur: z.boolean().default(true),
});

export const goalSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  targetAmount: z.number().finite().positive().max(1e12),
  currentBalance: z.number().finite().default(0),
  currency: z.string().trim().min(1).max(6),
  targetDate: z.string().nullable().optional(),
  colour: z.string().default("#5b6b7f"),
  icon: z.string().default("piggy-bank"),
  pinned: z.boolean().default(false),
  notes: z.string().nullable().optional(),
});

export const transactionSchema = z.object({
  type: z.enum(TX_TYPES),
  description: z.string().trim().min(1, "Description is required").max(120),
  merchant: z.string().trim().max(80).nullable().optional(),
  categoryId: z.string().trim().min(1).nullable().optional(),
  currency: z.string().trim().min(1).max(6),
  amount: z.number().finite().positive("Amount must be greater than 0").max(1e12)
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, "Amount can have at most 2 decimal places"),
  date: dateOnly.refine((value) => new Date(value) <= oneYearOut, "Date cannot be more than a year in the future"),
  accountId: z.string().trim().min(1).optional().nullable(),
  toAccountId: z.string().trim().min(1).nullable().optional(),
  accountRef: z.string().trim().min(1).optional().nullable(),
  toAccountRef: z.string().trim().min(1).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(30)).max(15).default([]),
  notes: z.string().trim().max(500).nullable().optional(),
  isRecurring: z.boolean().default(false),
  frequency: z.enum(FREQUENCIES).nullable().optional(),
  recurringEnds: dateOnly.nullable().optional(),
})
  .refine((data) => data.type !== "TRANSFER" || Boolean(data.toAccountId), { message: "A transfer needs a destination account", path: ["toAccountId"] })
  .refine((data) => data.type !== "TRANSFER" || !data.categoryId, { message: "A transfer has no category", path: ["categoryId"] })
  .refine((data) => data.type === "TRANSFER" || Boolean(data.categoryId), { message: "Category is required", path: ["categoryId"] })
  .refine((data) => data.type === "TRANSFER" || !data.toAccountId, { message: "Only a transfer has a destination account", path: ["toAccountId"] })
  .refine((data) => data.type !== "TRANSFER" || data.accountId !== data.toAccountId, { message: "Source and destination accounts must differ", path: ["toAccountId"] })
  .refine((data) => !data.isRecurring || Boolean(data.frequency), { message: "A recurring transaction needs a frequency", path: ["frequency"] });

export type TransactionInput = z.infer<typeof transactionSchema>;

// Money always leaves the server as a string (Prisma Decimal never reaches JSON.stringify as an object).
export const money = (value: unknown) => (value === null || value === undefined ? null : String(value));

export type AccountDto = {
  id: string; name: string; kind: string; currency: string; openingBalance: string; icon: string; color: string;
  logoUrl: string | null; sortOrder: number; archived: boolean;
};

export type CategoryDto = { id: string; name: string; group: string; isIncome: boolean; icon: string; color: string; sortOrder: number };
export type BudgetDto = { id: string; categoryId: string; currency: string; amount: string };
export type TransactionDto = {
  id: string; type: string; description: string; merchant: string | null; categoryId: string | null;
  currency: string; amount: string; date: string; accountId: string; toAccountId: string | null;
  tags: string[]; notes: string | null; isRecurring: boolean; frequency: string | null; recurringEnds: string | null;
  category?: { id: string; name: string; icon: string; color: string } | null;
  account?: { id: string; name: string; icon: string; color: string } | null;
  toAccount?: { id: string; name: string; icon: string; color: string } | null;
};
