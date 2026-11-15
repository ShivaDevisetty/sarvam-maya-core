"use client";

import { useEffect, useState } from "react";
import { expensesApi, type Currency } from "@/lib/expensesClient";
import type { AccountDto, CategoryDto, GoalDto } from "@/lib/expensesTypes";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { Chip } from "@/components/expenses/Chip";
import { ReceiptScannerModal } from "@/components/expenses/ReceiptScannerModal";
import { parseExpenseInput } from "@/lib/inAppParser";

// Budget's quick add (ADR 0019): the + on every tab opens this. Expense and income go to an account and a category;
// a transfer moves money between two accounts; Goal adds funds the way the goal is linked (its account: a transfer
// in; its category: a transaction there; neither: its saved amount goes up); Owed records money lent or borrowed.
export type Kind = "EXPENSE" | "INCOME" | "TRANSFER" | "GOAL" | "OWED";
const KINDS: { value: Kind; label: string }[] = [
  { value: "EXPENSE", label: "Expense" }, { value: "INCOME", label: "Income" }, { value: "TRANSFER", label: "Transfer" },
  { value: "GOAL", label: "Goal" }, { value: "OWED", label: "Owed" },
];
const todayKey = () => new Date().toLocaleDateString("en-CA");

// startKind / startGoalId: open on a kind (a goal's "+ Add funds" opens on Goal with that goal chosen).
export function QuickAddDrawer({ accounts, categories, currency, onClose, onSaved, startKind = "EXPENSE", startGoalId = "" }: {
  accounts: AccountDto[]; categories: CategoryDto[]; currency: Currency; onClose: () => void; onSaved: () => void; startKind?: Kind; startGoalId?: string;
}) {
  const open = accounts.filter((a) => !a.archived);
  const [kind, setKind] = useState<Kind>(startKind);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState(open.find((a) => a.currency === currency)?.id ?? open[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(todayKey());
  const [goals, setGoals] = useState<GoalDto[] | null>(null);
  const [goalId, setGoalId] = useState(startGoalId);
  const [direction, setDirection] = useState<"RECEIVABLE" | "PAYABLE">("RECEIVABLE");
  const [person, setPerson] = useState("");
  const [owedCurrency, setOwedCurrency] = useState<string>(currency);
  const [typed, setTyped] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (kind === "GOAL" && goals === null) expensesApi.goals().then(({ data }) => setGoals(data ?? [])); }, [kind, goals]);

  const account = open.find((a) => a.id === accountId);
  const goal = goals?.find((g) => g.id === goalId);
  const goalCategory = goal?.categoryId ? categories.find((c) => c.id === goal.categoryId) : undefined;
  const choices = categories.filter((c) => (kind === "INCOME" ? c.isIncome : !c.isIncome));
  const field = "h-12 w-full rounded-2xl bg-surface-muted px-3.5 text-base text-fg outline-none focus:ring-2 focus:ring-accent lg:text-sm";
  const label = "flex flex-col gap-1.5 text-[13px] text-muted";

  // "lunch 12.50 yesterday": the amount, what it was, the day and a matching category, filled in for a check.
  function fillFromText() {
    const parsed = parseExpenseInput(typed);
    if (parsed.type !== "EXPENSE") return setError("Type an expense, like “lunch 12.50 yesterday”.");
    if (parsed.amount) setAmount(String(parsed.amount));
    if (parsed.merchant || parsed.description) setDescription(parsed.merchant || parsed.description);
    if (parsed.dateYmd) setDate(parsed.dateYmd);
    const match = choices.find((c) => c.name.toLowerCase() === parsed.category.toLowerCase()) ?? choices.find((c) => parsed.category.toLowerCase().includes(c.name.toLowerCase()));
    if (match) setCategoryId(match.id);
    setError("");
  }

  async function transaction(body: Record<string, unknown>) {
    return expensesApi.createTransaction({ merchant: null, tags: [], notes: null, isRecurring: false, date, ...body });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter an amount above 0.");
    setSaving(true);
    setError("");
    let result: { error?: string } = {};
    if (kind === "EXPENSE" || kind === "INCOME") {
      result = await transaction({ type: kind, description: description.trim() || (choices.find((c) => c.id === categoryId)?.name ?? (kind === "INCOME" ? "Income" : "Expense")), amount: value, currency: account?.currency, accountId, categoryId: categoryId || null });
    } else if (kind === "TRANSFER") {
      result = await transaction({ type: "TRANSFER", description: description.trim() || "Transfer", amount: value, currency: account?.currency, accountId, toAccountId });
    } else if (kind === "GOAL") {
      if (!goal) result = { error: "Pick a goal." };
      else if (goal.accountId) result = await transaction({ type: "TRANSFER", description: `Goal: ${goal.name}`, amount: value, currency: goal.currency, accountId, toAccountId: goal.accountId });
      else if (goal.categoryId) result = await transaction({ type: goalCategory?.isIncome ? "INCOME" : "EXPENSE", description: `Goal: ${goal.name}`, amount: value, currency: goal.currency, accountId, categoryId: goal.categoryId });
      else result = await expensesApi.saveGoal({ id: goal.id, name: goal.name, targetAmount: Number(goal.targetAmount), startAmount: Number(goal.startAmount) + value, currency: goal.currency, targetDate: goal.targetDate, accountId: null, categoryId: null });
    } else {
      const res = await fetch("/api/banking/cashflow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direction, person: person.trim(), amount: value, currency: owedCurrency, description: description.trim() || null }) }).catch(() => null);
      result = res?.ok ? {} : { error: (await res?.json().catch(() => null))?.error ?? "Couldn't save that." };
    }
    setSaving(false);
    if (result.error) return setError(result.error);
    onSaved();
    onClose();
  }

  // Accounts a goal's transfer can come from: the goal's currency, not the goal's own account.
  const fromAccounts = kind === "GOAL" && goal ? open.filter((a) => a.currency === goal.currency && a.id !== goal.accountId) : open;
  const toAccounts = open.filter((a) => a.id !== accountId && a.currency === account?.currency);
  const needsAccount = kind !== "OWED" && !(kind === "GOAL" && goal && !goal.accountId && !goal.categoryId);

  // The scanner is its own full-screen layer: while it's open the drawer steps aside (its fields stay filled), so the
  // two never stack.
  if (scanning) {
    return (
      <ReceiptScannerModal categories={categories} onClose={() => setScanning(false)}
        onApply={(p) => { setAmount(p.amount); if (p.date) setDate(p.date); if (p.merchant) setDescription(p.merchant); if (p.categoryId) setCategoryId(p.categoryId); setScanning(false); }} />
    );
  }

  return (
    <Sheet label="Add" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">Add</h2><SheetCloseButton /></div>
        <Segmented<Kind> label="What to add" value={kind} onChange={(k) => { setKind(k); setCategoryId(""); setError(""); }}
          options={KINDS.map((k) => ({ ...k, className: "flex-1 !px-1 !text-[13px]" }))} />
        {kind === "EXPENSE" && (
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="quick-type">Type it</label>
            <input id="quick-type" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); fillFromText(); } }}
              placeholder="Type it: lunch 12.50 yesterday" className={field} />
            <button type="button" onClick={fillFromText} disabled={!typed.trim()} className="h-12 shrink-0 rounded-2xl bg-surface-muted px-4 text-sm font-bold text-fg disabled:text-muted">Fill</button>
          </div>
        )}
        <label className={label}>Amount
          <input required type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)}
            className={`${field} h-16 text-[28px] font-extrabold lg:text-[28px]`} placeholder="0.00" />
        </label>

        {kind === "GOAL" && (
          <label className={label}>Goal
            <select required value={goalId} onChange={(e) => { setGoalId(e.target.value); setAccountId(""); }} className={field}>
              <option value="">{goals === null ? "Loading…" : goals.length ? "Choose a goal" : "No goals yet"}</option>
              {(goals ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            {goal && <span className="text-xs">{goal.accountId ? "Adds a transfer into its account." : goal.categoryId ? "Adds a transaction in its category." : "Raises its saved amount."}</span>}
          </label>
        )}

        {kind === "OWED" && (
          <>
            <Segmented<"RECEIVABLE" | "PAYABLE"> label="Direction" value={direction} onChange={setDirection}
              options={[{ value: "RECEIVABLE", label: "I lent", className: "flex-1" }, { value: "PAYABLE", label: "I borrowed", className: "flex-1" }]} />
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <label className={label}>{direction === "RECEIVABLE" ? "Who owes you" : "Who you owe"}
                <input required maxLength={80} value={person} onChange={(e) => setPerson(e.target.value)} className={field} /></label>
              <label className={label}>Currency
                <select value={owedCurrency} onChange={(e) => setOwedCurrency(e.target.value)} className={field}><option value="USD">USD</option><option value="INR">INR</option></select></label>
            </div>
          </>
        )}

        {kind !== "GOAL" && (
          <label className={label}>{kind === "OWED" ? "What it was for (optional)" : "What for (optional)"}
            <input maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} className={field} placeholder={kind === "TRANSFER" ? "Transfer" : ""} /></label>
        )}

        {(kind === "EXPENSE" || kind === "INCOME") && (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-[13px] text-muted">Category</legend>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {choices.map((c) => (
                <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(categoryId === c.id ? "" : c.id)}
                  className={`hit inline-flex h-10 items-center gap-1.5 rounded-full pl-1.5 pr-3 text-[13px] font-semibold ${categoryId === c.id ? "bg-container text-on-container ring-2 ring-accent" : "bg-surface-muted text-fg"}`}>
                  <Chip icon={c.icon} color={c.color} size={26} round />{c.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {needsAccount && (
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>{kind === "TRANSFER" || (kind === "GOAL" && goal?.accountId) ? "From" : kind === "INCOME" ? "Into" : "From"}
              <select required value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
                <option value="">Account</option>
                {fromAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select></label>
            {kind === "TRANSFER" ? (
              <label className={label}>To
                <select required value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} className={field}>
                  <option value="">Account</option>
                  {toAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select></label>
            ) : (
              <label className={label}>Date
                <input required type="date" max={todayKey()} value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <div className="flex gap-2.5">
          {kind === "EXPENSE" && (
            <button type="button" onClick={() => setScanning(true)} className="h-12 rounded-card bg-surface-muted px-4 text-sm font-bold text-fg">Scan receipt</button>
          )}
          <button type="submit" disabled={saving} className="h-12 flex-1 rounded-card bg-accent text-[15px] font-extrabold text-on-accent disabled:opacity-60">
            {saving ? "Saving…" : `Save ${KINDS.find((k) => k.value === kind)!.label.toLowerCase()}`}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
