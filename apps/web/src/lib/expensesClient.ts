"use client";

import { CURRENCY_DECIMALS, CURRENCY_SYMBOL, type AccountDto, type BudgetDto, type CategoryDto, type GoalDto, type TransactionDto } from "@/lib/expensesTypes";
import { formatAmount } from "@/lib/display";
import { currentDisplay, inViewCurrency } from "@/lib/displayState";
import { dateLocale } from "./displayState";
import { setAccountRules } from "./categoryRules";
import type { ImportPreferences } from "./importPreferences";

export type Currency = string;
export type CurrencyFilter = Currency | "ALL";

// An amount without its sign, in the account's number format (Settings > Preferences > Formatting). `short` lets a
// headline total show as 12.3K when Short numbers is on.
export function formatMoney(value: number, from: string = "USD", opts: { short?: boolean } = {}) {
  return signedMoney(Math.abs(value), from, opts);
}

// The same amount with its minus sign, for a figure that can go below zero (a balance, a shortfall, a change).
export function signedMoney(value: number, from: string = "USD", opts: { short?: boolean } = {}) {
  const { amount, currency } = inViewCurrency(value, from);
  const symbol = CURRENCY_SYMBOL[currency] ?? "$";
  const decimals = CURRENCY_DECIMALS[currency] ?? (currency === "JPY" || currency === "KRW" ? 0 : 2);
  const shown = Math.abs(amount) < 0.5 / 10 ** decimals ? 0 : amount; // never "-₹0"
  return formatAmount(shown, symbol, currentDisplay(), { currency, decimals, ...opts });
}

// In the account's own currency (never the header picker's), signed and to the cent: what's compared with a bank
// statement, or about to be saved.
export function exactMoney(value: number, currency: string) {
  return formatAmount(value, CURRENCY_SYMBOL[currency] ?? "", currentDisplay(), { currency, decimals: 2 });
}

export function monthLabel(month: string) {
  return new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" });
}

export function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const currentMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

async function api<T>(url: string, init?: RequestInit): Promise<{ data?: T; error?: string; status: number }> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) return { error: body?.error ?? "Something went wrong", status: response.status };
  return { data: body as T, status: response.status };
}

export const expensesApi = {
  remittances: () => api<{ rows: RemittanceDto[]; ytd: Record<string, number> }>("/api/finance/remittances"),
  createRemittance: (body: unknown) => api<RemittanceDto>("/api/finance/remittances", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  accounts: () => api<AccountDto[]>("/api/expenses/accounts"),
  createAccount: (body: unknown) => api<AccountDto>("/api/expenses/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  updateAccount: (id: string, body: unknown) => api<AccountDto>(`/api/expenses/accounts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  deleteAccount: (id: string) => api<{ ok: true }>(`/api/expenses/accounts/${id}`, { method: "DELETE" }),

  categories: () => api<CategoryDto[]>("/api/expenses/categories"),
  createCategory: (body: unknown) => api<CategoryDto>("/api/expenses/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  updateCategory: (id: string, body: unknown) => api<CategoryDto>(`/api/expenses/categories/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  deleteCategory: (id: string) => api<{ ok: true; orphanedTransactions: number }>(`/api/expenses/categories/${id}`, { method: "DELETE" }),

  // today: the browser's own YYYY-MM-DD, so each budget's period follows this account's day (ADR 0019).
  budgets: (today: string) => api<BudgetDto[]>(`/api/expenses/budgets?today=${today}`),
  saveBudget: (body: { id?: string } & Record<string, unknown>) => api<{ id: string }>("/api/expenses/budgets", { method: body.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  deleteBudget: (id: string) => api<{ ok: true }>(`/api/expenses/budgets?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Budget's sample data for this account (ADR 0019 release 3).
  sample: () => api<{ on: boolean }>("/api/expenses/sample"),
  loadSample: (today: string) => api<{ on: boolean }>("/api/expenses/sample", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ today }) }),
  clearSample: () => api<{ on: boolean }>("/api/expenses/sample", { method: "DELETE" }),

  goals: () => api<GoalDto[]>("/api/expenses/goals"),
  saveGoal: (body: { id?: string } & Record<string, unknown>) => api<GoalDto>("/api/expenses/goals", { method: body.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  deleteGoal: (id: string) => api<{ ok: true }>(`/api/expenses/goals?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  transactions: (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return api<TransactionDto[]>(`/api/expenses/transactions?${search}`);
  },
  paymentReference: (id: string) => api<{ paymentRef: string | null }>(`/api/expenses/transactions/${encodeURIComponent(id)}`, { cache: "no-store" }),
  createTransaction: (body: unknown) => api<TransactionDto>("/api/expenses/transactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  updateTransaction: (id: string, body: unknown) => api<TransactionDto>(`/api/expenses/transactions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  deleteTransaction: (id: string) => api<{ ok: true }>(`/api/expenses/transactions/${id}`, { method: "DELETE" }),

  summary: (month: string, currency: CurrencyFilter) => api<SummaryResponse>(`/api/expenses/summary?month=${month}&currency=${currency}`),
};

export type RemittanceDto = {
  id: string; recipientAlias: string; provider: string | null; reference: string | null; sourceCurrency: string; destinationCurrency: string;
  sourceAmount: number; destinationAmount: number; feeAmount: number; effectiveRate: number | null; status: string;
  sentOn: string | null; estimatedOn: string | null; settledOn: string | null; notes: string | null;
};

export type CurrencySummary = {
  totals: { income: number; expense: number; net: number; transactionCount: number; recurringCount: number };
  byCategory: { categoryId: string; name: string; icon: string; color: string; total: number }[];
  byMerchant: { merchant: string; total: number }[];
  trend: { month: string; income: number; expense: number }[];
  average: { average: number; thisMonth: number; variancePct: number };
  budgets: { id: string; name: string; categoryIds: string[]; pinned: boolean; icon: string; color: string; limit: number; spent: number; status: "ok" | "close" | "over" }[];
  accounts: { id: string; name: string; kind: string; icon: string; color: string; logoUrl: string | null; balance: number; inThisMonth: number; outThisMonth: number; archived: boolean; txCount: number; lastActivity: string | null }[];
};
export type SummaryResponse = { month: string; currencies: Record<string, CurrencySummary> };

// What the statement import remembers (/api/finance/import-settings). Its merchant rules also go to the category rules,
// so Quick add and the receipt scanner pick the same category; a failed load leaves the built-in rules.
export async function loadImportSettings(): Promise<ImportPreferences> {
  const saved: ImportPreferences = await fetch("/api/finance/import-settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null) ?? { rules: [], templates: [] };
  setAccountRules(saved.rules);
  return saved;
}
