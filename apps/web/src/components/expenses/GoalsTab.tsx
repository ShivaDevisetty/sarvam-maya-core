"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency } from "@/lib/expensesClient";
import { CURRENCIES, type AccountDto, type CategoryDto, type GoalDto } from "@/lib/expensesTypes";
import { dateLocale } from "@/lib/displayState";
import { ProgressCard } from "@/components/budget/cards";
import { QuickAddDrawer } from "@/components/budget/QuickAddDrawer";
import { Celebration } from "@/components/ui/Celebration";
import { newlyReached, type GoalSeen } from "@/lib/motionState";

// Savings goals (ADR 0019). Saved so far comes from the linked account's balance, else the starting amount plus the
// linked category's transactions, else the starting amount, which you update yourself.
// Which goals this device last saw reached (M19): a goal is celebrated once, when it's first seen reached after being
// seen short of its target, never for one that was already reached. This device only; it holds goal ids and nothing else.
const SEEN_KEY = "sarvix.goalsSeen";

type Draft = { id?: string; name: string; targetAmount: string; startAmount: string; currency: Currency; targetDate: string; accountId: string; categoryId: string };

export function GoalsTab({ accounts, categories, currency }: { accounts: AccountDto[]; categories: CategoryDto[]; currency: Currency }) {
  const [goals, setGoals] = useState<GoalDto[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [funding, setFunding] = useState<string | null>(null); // the goal "+ Add funds" opened quick add for
  const [party, setParty] = useState<GoalDto | null>(null);
  const endParty = useCallback(() => setParty(null), []);

  const load = useCallback(async () => {
    const { data, error: err } = await expensesApi.goals();
    if (err) setError(err);
    setGoals(data ?? []);
    if (!data) return;
    let seen: GoalSeen = {};
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as GoalSeen; } catch { /* private mode or an old value */ }
    const { celebrate, next } = newlyReached(seen, data.map((g) => ({ id: g.id, reached: Number(g.targetAmount) > 0 && g.saved >= Number(g.targetAmount) })));
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    const first = data.find((g) => g.id === celebrate[0]);
    if (first) setParty(first);
  }, []);
  useEffect(() => { load(); }, [load]);

  const blank = (): Draft => ({ name: "", targetAmount: "", startAmount: "0", currency, targetDate: "", accountId: "", categoryId: "" });
  const edit = (g: GoalDto): Draft => ({ id: g.id, name: g.name, targetAmount: g.targetAmount, startAmount: g.startAmount, currency: g.currency as Currency, targetDate: g.targetDate ?? "", accountId: g.accountId ?? "", categoryId: g.categoryId ?? "" });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError("");
    const { error: err } = await expensesApi.saveGoal({
      ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), targetAmount: Number(draft.targetAmount), startAmount: Number(draft.startAmount || 0),
      currency: draft.currency, targetDate: draft.targetDate || null, accountId: draft.accountId || null, categoryId: draft.categoryId || null,
    });
    if (err) return setError(err);
    setDraft(null);
    load();
  }

  async function remove(goal: GoalDto) {
    if (!window.confirm(`Remove the goal "${goal.name}"? Its account and transactions stay.`)) return;
    const { error: err } = await expensesApi.deleteGoal(goal.id);
    if (err) return setError(err);
    load();
  }

  const field = "h-10 rounded-xl border border-line bg-surface px-3 text-base text-fg outline-none focus:border-accent lg:text-sm"; // 16px on phones: no zoom on focus
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const list = goals ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Link a goal to an account to follow its balance, or to a category to add up its transactions.</p>
        {!draft && <button type="button" onClick={() => setDraft(blank())} className="flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-bold text-on-accent"><Plus size={14} /> Add goal</button>}
      </div>

      {draft && (
        <form onSubmit={save} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-base font-bold">{draft.id ? "Edit goal" : "New goal"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Name</span>
              <input required maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} placeholder="Trip to Japan, New laptop…" /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Target</span>
              <input required type="number" inputMode="decimal" min="0.01" step="0.01" value={draft.targetAmount} onChange={(e) => setDraft({ ...draft, targetAmount: e.target.value })} className={field} /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Currency</span>
              <select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency, accountId: "" })} className={field}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Target date (optional)</span>
              <input type="date" value={draft.targetDate} onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })} className={field} /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Account (optional)</span>
              <select value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })} className={field}>
                <option value="">None</option>
                {accounts.filter((a) => a.currency === draft.currency && !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select></label>
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Category (optional)</span>
              <select value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })} className={field}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
            {!draft.accountId && (
              <label className="flex flex-col gap-1 text-sm"><span className="text-muted">{draft.categoryId ? "Saved before the category" : "Saved so far"}</span>
                <input type="number" inputMode="decimal" min="0" step="0.01" value={draft.startAmount} onChange={(e) => setDraft({ ...draft, startAmount: e.target.value })} className={field} /></label>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-expense">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="h-10 rounded-full bg-accent px-5 text-[13px] font-bold text-on-accent">Save goal</button>
            <button type="button" onClick={() => { setDraft(null); setError(""); }} className="h-10 rounded-full bg-surface-muted px-5 text-[13px] font-bold text-fg">Cancel</button>
          </div>
        </form>
      )}

      {goals === null ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading…</p>
        : list.length === 0 && !draft ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">No goals yet. Add one for something you&apos;re saving towards.</p>
        : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((g) => {
              const target = Number(g.targetAmount);
              const left = Math.max(0, target - g.saved);
              const cur = g.currency as Currency;
              const link = g.accountId ? `Account: ${accountById.get(g.accountId)?.name ?? "removed"}` : g.categoryId ? `Category: ${categoryById.get(g.categoryId)?.name ?? "removed"}` : "Updated by hand";
              const by = g.targetDate ? ` · by ${new Date(`${g.targetDate}T00:00:00`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" })}` : "";
              return (
                <ProgressCard key={g.id} title={g.name} icon={g.icon} color={g.color} note={`${link}${by}`} done={g.saved} total={target} currency={cur} doneClass="text-income"
                  actions={<>
                    <button type="button" onClick={() => setDraft(edit(g))} aria-label={`Edit ${g.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-fg"><Pencil size={15} /></button>
                    <button type="button" onClick={() => remove(g)} aria-label={`Remove ${g.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-expense"><Trash2 size={15} /></button>
                  </>}
                  footer={
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold tabular-nums text-muted">{left > 0 ? `${formatMoney(left, cur)} to go` : "Reached"}</span>
                      <button type="button" onClick={() => setFunding(g.id)} className="h-9 rounded-full bg-container px-4 text-[13px] font-bold text-on-container">+ Add funds</button>
                    </div>
                  } />
              );
            })}
          </div>
        )}
      {error && !draft && <p role="alert" className="text-sm text-expense">{error}</p>}
      {party && <Celebration key={party.id} title="Goal reached" line={party.name} onDone={endParty} />}
      {funding && (
        <QuickAddDrawer accounts={accounts} categories={categories} currency={currency} startKind="GOAL" startGoalId={funding}
          onClose={() => setFunding(null)} onSaved={load} />
      )}
    </div>
  );
}
