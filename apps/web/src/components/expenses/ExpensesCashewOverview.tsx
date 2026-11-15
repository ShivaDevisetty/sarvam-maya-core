"use client";

import { useState } from "react";
import { formatMoney, monthLabel, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { CURRENCY_SYMBOL, type TransactionDto } from "@/lib/expensesTypes";
import { percent } from "@/lib/displayState";
import { dateLocale } from "@/lib/displayState";
import { ChevronRight } from "@/components/icons/lucide";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";

const PALETTE = ["#22c55e", "#3b82f6", "#eab308", "#f97316", "#ec4899", "#14b8a6", "#ef4444", "#06b6d4"];
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", timeZone: "UTC" });
const long = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" });
const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 2) || "?";

export function ExpensesCashewOverview({
  currencies,
  summaries,
  month,
  transactions,
  onGoto,
}: {
  currencies: Currency[];
  summaries: Record<string, CurrencySummary>;
  month: string;
  transactions: TransactionDto[];
  onGoto: (tab: "budgets" | "transactions" | "categories") => void;
}) {
  return (
    <div className="flex w-full flex-col gap-8">
      {currencies.length === 0 && (
        <div className="rounded-card border border-surface-muted bg-surface p-12 text-center text-sm text-muted">
          No transactions recorded yet for {monthLabel(month)}.
        </div>
      )}

      {currencies.map((cu) => {
        const sm = summaries[cu];
        if (!sm) return null;
        return <CurrencyOverviewBlock key={cu} cu={cu} sm={sm} month={month} currenciesCount={currencies.length} recent={transactions.filter((t) => t.currency === cu).slice(0, 5)} onGoto={onGoto} />;
      })}
    </div>
  );
}

// One currency's month, in the approved layout: what came in and went out (four figures on laptops, two on phones),
// six months of earned and spent bars (tap a month to read it), the month's categories, and on laptops its latest
// transactions; budgets and top merchants follow.
function CurrencyOverviewBlock({
  cu,
  sm,
  month,
  currenciesCount,
  recent,
  onGoto,
}: {
  cu: Currency;
  sm: CurrencySummary;
  month: string;
  currenciesCount: number;
  recent: TransactionDto[];
  onGoto: (tab: "budgets" | "transactions" | "categories") => void;
}) {
  const m = (v: number) => formatMoney(v, cu);
  const ms = (v: number) => formatMoney(v, cu, { short: true });
  const { totals, average, byCategory, byMerchant, budgets, trend } = sm;
  const [picked, setPicked] = useState<string | null>(null);

  const rate = totals.income > 0 ? totals.net / totals.income : null;
  const vsAvg = average.average > 0 ? totals.expense / average.average - 1 : null;
  const catTotal = byCategory.reduce((t, c) => t + c.total, 0);
  const catTop = Math.max(1, ...byCategory.map((c) => c.total));
  const budgetLimit = budgets.reduce((t, b) => t + b.limit, 0);
  const budgetSpent = budgets.reduce((t, b) => t + b.spent, 0);
  const barTop = Math.max(1, ...trend.flatMap((t) => [t.income, t.expense]));
  const shown = trend.find((t) => t.month === picked) ?? trend.find((t) => t.month === month) ?? trend[trend.length - 1];

  const stats = [
    { label: "Earned", value: ms(totals.income), hint: `${totals.transactionCount} transactions · ${totals.recurringCount} recurring`, dot: "bg-income", fg: "text-income", phone: true },
    { label: "Spent", value: ms(totals.expense), hint: vsAvg === null ? "No average yet" : `${vsAvg > 0 ? "▲" : "▼"} ${percent(Math.abs(vsAvg))} vs your average`, dot: "bg-expense", fg: "text-expense", phone: true },
    { label: totals.net >= 0 ? "Saved" : "Overspent", value: ms(Math.abs(totals.net)), hint: rate === null ? "Nothing came in yet" : `${percent(Math.max(0, rate))} of what came in`, dot: "bg-accent", fg: "text-fg", phone: false },
    { label: "Budget left", value: budgetLimit ? ms(Math.max(0, budgetLimit - budgetSpent)) : "—", hint: budgetLimit ? `of ${m(budgetLimit)} this month` : "No budgets set", dot: "bg-accent/40", fg: "text-fg", phone: false },
  ];

  return (
    <div className="flex w-full flex-col gap-4 lg:gap-5">
      {currenciesCount > 1 && (
        <div className="flex items-center gap-2 border-b border-surface-muted pb-2 text-base font-bold text-fg">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-container text-xs font-bold text-on-container">
            {CURRENCY_SYMBOL[cu]}
          </span>
          <span>{cu} Breakdown</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.map((s) => (
          <section key={s.label} aria-label={s.label} className={`min-w-0 flex-col gap-1 rounded-card bg-surface p-4 shadow-card ${s.phone ? "flex" : "hidden lg:flex"}`}>
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />{s.label}</span>
            <span className={`text-[22px] font-extrabold leading-tight tabular-nums [overflow-wrap:anywhere] ${s.fg}`}>{s.value}</span>
            <span className="hidden text-xs text-muted lg:block">{s.hint}</span>
          </section>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <figure className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-card lg:p-5">
          <figcaption className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-bold text-fg">Last 6 months</h3>
            <span className="flex items-center gap-3 text-xs text-muted">
              <span className="hidden items-center gap-1.5 lg:flex"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-income" />Earned</span>
              <span className="hidden items-center gap-1.5 lg:flex"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-expense" />Spent</span>
              <span className="lg:hidden">Tap a month</span>
            </span>
          </figcaption>
          {shown && <p className="text-xs text-muted">{long(shown.month)}: earned <span className="font-semibold text-income">{ms(shown.income)}</span>, spent <span className="font-semibold text-expense">{ms(shown.expense)}</span></p>}
          <div role="group" aria-label="Earned and spent per month" className="grid h-[190px] grid-cols-6 items-end">
            {trend.map((t) => {
              const on = t.month === shown?.month;
              return (
                <button key={t.month} type="button" onClick={() => setPicked(t.month)} aria-pressed={on}
                  aria-label={`${long(t.month)}: earned ${m(t.income)}, spent ${m(t.expense)}`}
                  className={`flex h-full flex-col items-center justify-end gap-2 ${on ? "" : "opacity-50"}`}>
                  <span className="flex h-[150px] items-end gap-1 lg:gap-1.5">
                    <span className="w-3.5 rounded-full bg-income lg:w-[18px]" style={{ height: `${Math.max(4, (t.income / barTop) * 150)}px` }} />
                    <span className="w-3.5 rounded-full bg-expense lg:w-[18px]" style={{ height: `${Math.max(4, (t.expense / barTop) * 150)}px` }} />
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${on ? "bg-container font-bold text-on-container" : ""}`}>{short(t.month)}</span>
                </button>
              );
            })}
          </div>
        </figure>

        {/* Phones: each category is its own card; laptops: one card with plain rows (no card inside a card). */}
        <section aria-labelledby={`cat-${cu}`} className="flex flex-col gap-2.5 lg:gap-3 lg:rounded-card lg:bg-surface lg:p-5 lg:shadow-card">
          <div className="flex items-baseline justify-between">
            <h3 id={`cat-${cu}`} className="text-[17px] font-bold text-fg lg:text-[15px]">{long(month)} by category</h3>
            <button type="button" onClick={() => onGoto("categories")} className="text-[13px] font-semibold text-accent">All</button>
          </div>
          {byCategory.length === 0 || catTotal === 0 ? (
            <p className="rounded-card bg-surface p-4 text-sm text-muted shadow-card lg:bg-transparent lg:p-0 lg:shadow-none">No categorised spending this month.</p>
          ) : byCategory.slice(0, 5).map((c, i) => (
            <div key={c.categoryId} className="flex items-center gap-3 rounded-2xl bg-surface px-3.5 py-2.5 shadow-card lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
              <span aria-hidden="true" className="cat-tile grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-[13px] font-extrabold text-fg lg:h-9 lg:w-9 lg:rounded-xl" style={{ "--cat": c.color || PALETTE[i % PALETTE.length] } as React.CSSProperties}>{initials(c.name)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2 text-sm font-semibold"><span className="truncate">{c.name}</span><span className="tabular-nums">{m(c.total)}</span></span>
                <span className="mt-1.5 block h-1.5 rounded-full bg-surface-muted"><span className="block h-1.5 rounded-full bg-accent" style={{ width: `${(c.total / catTop) * 100}%` }} /></span>
              </span>
            </div>
          ))}
        </section>
      </div>

      <section aria-labelledby={`tx-${cu}`} className="hidden rounded-card bg-surface p-5 shadow-card lg:block">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h3 id={`tx-${cu}`} className="text-[15px] font-bold text-fg">Latest transactions</h3>
          <button type="button" onClick={() => onGoto("transactions")} className="flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold">All transactions</button>
        </div>
        {recent.length === 0 ? <p className="py-4 text-sm text-muted">No transactions this month.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-semibold">Description</th><th className="font-semibold">Category</th><th className="hidden font-semibold 2xl:table-cell">Account</th><th className="font-semibold">Date</th><th className="text-right font-semibold">Amount</th></tr></thead>
            <tbody>
              {recent.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="max-w-[260px] py-2 pr-3 font-semibold"><span className="flex min-w-0 items-center gap-2.5"><MerchantAvatar name={t.merchant || t.description} fallback={t.description || t.merchant || ""} size={30} /><span className="truncate">{t.description || t.merchant || "—"}</span></span></td>
                  <td className="pr-3"><span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold">{t.category?.name ?? "—"}</span></td>
                  <td className="hidden max-w-[160px] truncate pr-3 text-muted 2xl:table-cell">{t.account?.name ?? "—"}</td>
                  <td className="whitespace-nowrap pr-3 text-muted">{new Date(t.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</td>
                  <td className={`whitespace-nowrap text-right font-bold tabular-nums ${t.type === "INCOME" ? "text-income" : t.type === "EXPENSE" ? "text-expense" : ""}`}>{t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{m(Number(t.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>


      {/* Budgets & Top Merchants */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Budgets Progress (6 cols) */}
        <div className="flex flex-col rounded-card bg-surface p-6 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">Active Budgets</h3>
              <p className="text-xs text-muted">
                {budgets.length > 0 ? `${budgets.filter((b) => b.status === "over").length} over limit` : "No budgets set"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoto("budgets")}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-container/40"
            >
              <span>Manage</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {budgets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-surface-muted p-8 text-center">
                <p className="text-sm font-medium text-fg">No budgets for this month</p>
                <button
                  type="button"
                  onClick={() => onGoto("budgets")}
                  className="mt-2 text-xs font-semibold text-accent hover:underline"
                >
                  Create a category budget
                </button>
              </div>
            ) : (
              budgets.map((b) => {
                const pct = b.limit > 0 ? Math.min(100, Math.round((b.spent / b.limit) * 100)) : 0;
                const isOver = b.status === "over";
                return (
                  <div key={b.categoryId} className="flex flex-col gap-1.5 rounded-2xl bg-surface-muted/40 p-3.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-fg">{b.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-fg">{m(b.spent)}</span>
                        <span className="text-xs text-muted">/ {m(b.limit)}</span>
                        {isOver && (
                          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            Over
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${isOver ? "bg-rose-500" : pct > 80 ? "bg-amber-500" : "bg-accent"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Top Merchants (6 cols) */}
        <div className="flex flex-col rounded-card bg-surface p-6 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">Top Merchants</h3>
              <p className="text-xs text-muted">Where your money goes</p>
            </div>
            <button
              type="button"
              onClick={() => onGoto("transactions")}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-container/40"
            >
              <span>Transactions</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {byMerchant.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No merchant records logged yet</p>
            ) : (
              byMerchant.slice(0, 5).map((r, i) => (
                <div
                  key={r.merchant}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-muted text-xs font-bold text-muted">
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium text-fg">{r.merchant}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted">
                      {percent(catTotal ? r.total / catTotal : 0)}
                    </span>
                    <span className="text-sm font-bold text-fg">{m(r.total)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
