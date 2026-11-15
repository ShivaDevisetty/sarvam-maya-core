"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { BUDGET_PERIODS, type BudgetDto, type CategoryDto } from "@/lib/expensesTypes";
import { budgetStatus } from "@/lib/budgetPeriods";
import { dateLocale } from "@/lib/displayState";
import { BudgetHistoryBarChart } from "@/components/ui/charts/BudgetHistoryBarChart";
import { Chip } from "./Chip";
import { BudgetRing } from "./charts";

// Budgets (ADR 0019): weekly, monthly or custom limits over some spending categories, or over all spending; pinned
// first. Each shows its current period and, weekly and monthly, the 6 before it.
const PERIOD_LABEL: Record<(typeof BUDGET_PERIODS)[number], string> = { WEEKLY: "Weekly", MONTHLY: "Monthly", CUSTOM: "Custom dates" };
const todayKey = () => new Date().toLocaleDateString("en-CA"); // the browser's own day, YYYY-MM-DD
const asDate = (key: string) => new Date(`${key}T00:00:00`);

function windowLabel(period: BudgetDto["period"], start: string, end: string, short = false) {
  const locale = dateLocale();
  if (period === "MONTHLY") return asDate(start).toLocaleDateString(locale, short ? { month: "short" } : { month: "long", year: "numeric" });
  const day = (key: string) => asDate(key).toLocaleDateString(locale, { day: "numeric", month: "short" });
  return period === "WEEKLY" && short ? day(start) : `${day(start)} – ${day(end)}`;
}

type Draft = { id?: string; name: string; amount: string; period: BudgetDto["period"]; startDate: string; endDate: string; categoryIds: string[]; pinned: boolean };
const EMPTY: Draft = { name: "", amount: "", period: "MONTHLY", startDate: "", endDate: "", categoryIds: [], pinned: false };

export function BudgetTab({ currency, summary, categories, onChanged }: { currency: Currency; summary: CurrencySummary; categories: CategoryDto[]; onChanged: () => void }) {
  const [budgets, setBudgets] = useState<BudgetDto[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await expensesApi.budgets(todayKey());
    if (err) setError(err);
    setBudgets((data ?? []).filter((b) => b.currency === currency));
  }, [currency]);
  useEffect(() => { load(); }, [load]);

  // Spending categories, plus any the open budget already has (one may have become an income category since).
  const choices = categories.filter((c) => !c.isIncome || draft?.categoryIds.includes(c.id));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const list = budgets ?? [];
  // The ring adds up monthly budgets only: a week's and a month's spending don't add up to anything.
  const monthly = list.filter((b) => b.period === "MONTHLY");
  const totalLimit = monthly.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = monthly.reduce((sum, b) => sum + b.current.spent, 0);
  const covered = new Set(list.flatMap((b) => b.categoryIds));
  const coversAll = list.some((b) => b.categoryIds.length === 0);
  const unbudgeted = coversAll ? [] : summary.byCategory.filter((c) => !covered.has(c.categoryId));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError("");
    const custom = draft.period === "CUSTOM";
    const { error: err } = await expensesApi.saveBudget({
      ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), amount: Number(draft.amount), currency, period: draft.period,
      startDate: custom ? draft.startDate || null : null, endDate: custom ? draft.endDate || null : null, categoryIds: draft.categoryIds, pinned: draft.pinned,
    });
    if (err) return setError(err);
    setDraft(null);
    onChanged(); // reloads the page's data, and this tab with it
  }

  async function remove(budget: BudgetDto) {
    if (!window.confirm(`Remove the budget "${budget.name}"? Its transactions stay.`)) return;
    const { error: err } = await expensesApi.deleteBudget(budget.id);
    if (err) return setError(err);
    onChanged();
  }

  const edit = (b: BudgetDto) => setDraft({ id: b.id, name: b.name, amount: b.amount, period: b.period, startDate: b.startDate ?? "", endDate: b.endDate ?? "", categoryIds: b.categoryIds, pinned: b.pinned });
  const toggleCategory = (id: string) => setDraft((d) => d && { ...d, categoryIds: d.categoryIds.includes(id) ? d.categoryIds.filter((x) => x !== id) : [...d.categoryIds, id] });
  const field = "h-10 rounded-xl border border-line bg-surface px-3 text-base text-fg outline-none focus:border-accent lg:text-sm"; // 16px on phones: no zoom on focus

  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-5 rounded-card bg-surface p-5 shadow-card">
          <BudgetRing pct={totalLimit > 0 ? totalSpent / totalLimit : 0} size={110} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{monthly.length ? `${formatMoney(totalSpent, currency)} of ${formatMoney(totalLimit, currency)} spent this month` : "No monthly budgets"}</p>
            <p className="mt-1 text-xs text-muted">{monthly.length} monthly budget{monthly.length === 1 ? "" : "s"}{list.length > monthly.length ? `, and ${list.length - monthly.length} weekly or custom below` : ""}. Spent this month in all: {formatMoney(summary.totals.expense, currency)}.</p>
          </div>
          {!draft && <button type="button" onClick={() => setDraft({ ...EMPTY })} className="flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-bold text-on-accent"><Plus size={14} /> Add budget</button>}
        </div>

        {draft && (
          <form onSubmit={save} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
            <h2 className="text-base font-bold">{draft.id ? "Edit budget" : "New budget"}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Name</span>
                <input required maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} placeholder="Groceries, Weekend fun…" /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Limit ({currency})</span>
                <input required type="number" inputMode="decimal" min="0.01" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className={field} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Period</span>
                <select value={draft.period} onChange={(e) => setDraft({ ...draft, period: e.target.value as Draft["period"] })} className={field}>
                  {BUDGET_PERIODS.map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
                </select></label>
              {draft.period === "CUSTOM" && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-sm"><span className="text-muted">From</span>
                    <input required type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} className={field} /></label>
                  <label className="flex flex-col gap-1 text-sm"><span className="text-muted">To</span>
                    <input required type="date" min={draft.startDate || undefined} value={draft.endDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} className={field} /></label>
                </div>
              )}
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm text-muted">Categories <span className="text-xs">(none: all spending)</span></legend>
              <div className="flex flex-wrap gap-2">
                {choices.map((c) => {
                  const on = draft.categoryIds.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => toggleCategory(c.id)}
                      className={`hit inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold ${on ? "border-accent bg-container text-on-container" : "border-line bg-surface text-fg"}`}>
                      <Chip icon={c.icon} color={c.color} size={22} />{c.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.pinned} onChange={(e) => setDraft({ ...draft, pinned: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" /> Pin it (shown first, here and on Home)</label>
            {error && <p role="alert" className="text-sm text-expense">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className="h-10 rounded-full bg-accent px-5 text-[13px] font-bold text-on-accent">Save budget</button>
              <button type="button" onClick={() => { setDraft(null); setError(""); }} className="h-10 rounded-full bg-surface-muted px-5 text-[13px] font-bold text-fg">Cancel</button>
            </div>
          </form>
        )}

        {budgets === null ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading…</p>
          : list.length === 0 && !draft ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">No budgets in {currency} yet. Add one for a few categories, or one limit for all your spending.</p>
          : (
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((b) => {
                const limit = Number(b.amount);
                const status = budgetStatus(b.current.spent, limit);
                const pct = limit > 0 ? Math.min(100, (b.current.spent / limit) * 100) : 0;
                const left = limit - b.current.spent;
                const first = b.categoryIds.length ? categoryById.get(b.categoryIds[0]) : undefined;
                const names = b.categoryIds.map((id) => categoryById.get(id)?.name).filter(Boolean).join(", ");
                return (
                  <article key={b.id} className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
                    <header className="flex items-start gap-3">
                      <Chip icon={first?.icon ?? "piggy-bank"} color={first?.color ?? "#5b6b7f"} size={40} />
                      <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-2 text-base font-bold"><span className="truncate" title={b.name}>{b.name}</span>{b.pinned && <span className="shrink-0 rounded-full bg-container px-2 py-0.5 text-[11px] font-semibold text-on-container">Pinned</span>}</h3>
                        <p className="truncate text-xs text-muted" title={names || "All spending"}>{PERIOD_LABEL[b.period]} · {windowLabel(b.period, b.current.start, b.current.end)} · {names || "All spending"}</p>
                      </div>
                      <button type="button" onClick={() => edit(b)} aria-label={`Edit ${b.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-fg"><Pencil size={15} /></button>
                      <button type="button" onClick={() => remove(b)} aria-label={`Remove ${b.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-expense"><Trash2 size={15} /></button>
                    </header>
                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-bold tabular-nums">{formatMoney(b.current.spent, currency)} <span className="font-normal text-muted">of {formatMoney(limit, currency)}</span></span>
                        <span className={`tabular-nums text-xs font-semibold ${left < 0 ? "text-expense" : "text-muted"}`}>{left < 0 ? "Over by " : "Left "}{formatMoney(Math.abs(left), currency)}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label={`${b.name}: ${Math.round(pct)}% used`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                        <div className={`h-full rounded-full ${status === "over" ? "bg-expense" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    {b.history.length > 1 && (
                      <BudgetHistoryBarChart height={110} currencyCode={currency}
                        data={b.history.map((w) => ({ period: windowLabel(b.period, w.start, w.end, true), spent: w.spent, budget: limit }))} />
                    )}
                  </article>
                );
              })}
            </div>
          )}
        {error && !draft && <p role="alert" className="text-sm text-expense">{error}</p>}
      </div>

      <div className="rounded-card bg-surface p-5 shadow-card">
        <h2 className="mb-1 text-sm font-semibold">Unbudgeted categories</h2>
        <p className="mb-3 text-xs text-muted">Spending this month in categories no budget covers.</p>
        {unbudgeted.length === 0 ? <p className="text-sm text-muted">Everything you spent on this month has a budget.</p> : unbudgeted.map((c) => (
          <div key={c.categoryId} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
            <Chip icon={c.icon} color={c.color} size={30} />
            <span className="flex-1 truncate text-sm">{c.name}</span>
            <span className="text-sm font-medium tabular-nums">{formatMoney(c.total, currency)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
