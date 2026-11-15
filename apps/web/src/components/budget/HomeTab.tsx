"use client";

import { useEffect, useState } from "react";
import { Plus } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import type { BudgetDto, CategoryDto, GoalDto, TransactionDto } from "@/lib/expensesTypes";
import { dateLocale } from "@/lib/displayState";
import { Chip } from "@/components/expenses/Chip";
import { BudgetPaceCard } from "./BudgetPaceCard";
import { ActivityFeed } from "./ActivityFeed";

// Budget › Home, Cashew's dashboard (ADR 0019): the accounts across the top, pinned budgets, goals and loans, what's
// due and what's owed, and (laptops: beside it) the month's activity. Everything is this account's own, from Neon.
type Loan = { id: string; lender: string; loanType: string; currency: string; originalAmount: number | null; currentBalance: number; monthlyPayment: number | null };
type Owed = { id: string; direction: "RECEIVABLE" | "PAYABLE"; person: string; currency: string; outstanding: number };
type Bill = { id: string; amount: number; currency: string; dueDate: string; paid: string };
type Sub = { id: string; amount: number; currency: string; nextRenewal: string; active: string };
type Goto = "transactions" | "budgets" | "goals" | "loans" | "accounts" | "scheduled";

const getJson = async <T,>(url: string): Promise<T | null> => {
  const res = await fetch(url, { cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as T) : null;
};
const addDays = (key: string, n: number) => { const d = new Date(`${key}T00:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };

export function HomeTab({ currencies, summaries, transactions, categories, today, onGoto }: {
  currencies: Currency[]; summaries: Record<string, CurrencySummary>; transactions: TransactionDto[]; categories: CategoryDto[]; today: string; onGoto: (tab: Goto) => void;
}) {
  const [budgets, setBudgets] = useState<BudgetDto[] | null>(null); // null until loaded: no "No budgets yet" flash
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [owed, setOwed] = useState<Owed[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);

  useEffect(() => {
    expensesApi.budgets(today).then(({ data }) => setBudgets(data ?? []));
    expensesApi.goals().then(({ data }) => setGoals(data ?? []));
    getJson<Loan[]>("/api/banking/loans").then((d) => setLoans(d ?? []));
    getJson<Owed[]>("/api/banking/cashflow").then((d) => setOwed(d ?? []));
    getJson<Bill[]>("/api/budget/scheduled").then((d) => setBills(d ?? []));
    getJson<Sub[]>("/api/budget/subscriptions").then((d) => setSubs(d ?? []));
  }, [today]);

  const inView = (currency: string) => currencies.includes(currency as Currency);
  const accounts = currencies.flatMap((cur) => (summaries[cur]?.accounts ?? []).filter((a) => !a.archived).map((a) => ({ ...a, currency: cur })));
  const byId = new Map(categories.map((c) => [c.id, c]));
  const shownBudgets = (budgets ?? []).filter((b) => inView(b.currency));
  const pinned = (shownBudgets.some((b) => b.pinned) ? shownBudgets.filter((b) => b.pinned) : shownBudgets).slice(0, 3);
  const cards = [...goals.filter((g) => inView(g.currency)).slice(0, 2).map((g) => ({ kind: "goal" as const, g })), ...loans.filter((l) => inView(l.currency)).slice(0, 2).map((l) => ({ kind: "loan" as const, l }))].slice(0, 4);
  const cur = currencies[0];
  const soon = addDays(today, 30);
  const due = [
    ...bills.filter((b) => b.paid !== "true" && inView(b.currency)).map((b) => ({ amount: b.amount, currency: b.currency, date: b.dueDate })),
    ...subs.filter((s) => s.active === "true" && inView(s.currency)).map((s) => ({ amount: s.amount, currency: s.currency, date: s.nextRenewal })),
  ];
  const upcoming = due.filter((d) => d.date >= today && d.date <= soon);
  const overdue = bills.filter((b) => b.paid !== "true" && inView(b.currency) && b.dueDate < today);
  const sumIn = (rows: { amount: number; currency: string }[]) => rows.filter((r) => r.currency === cur).reduce((s, r) => s + r.amount, 0);
  const open = owed.filter((o) => o.outstanding > 0 && inView(o.currency));
  const lent = open.filter((o) => o.direction === "RECEIVABLE");
  const borrowed = open.filter((o) => o.direction === "PAYABLE");
  const people = (rows: Owed[]) => (rows.length === 1 ? rows[0].person : rows.length ? `${rows.length} people` : "No one");

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Accounts: a row that scrolls sideways */}
        <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1" aria-label="Accounts">
          {accounts.map((a) => (
            <li key={a.id} className="shrink-0"><button type="button" onClick={() => onGoto("accounts")}
              className="flex h-full w-[15rem] min-w-[164px] max-w-[15rem] flex-col items-start rounded-card bg-surface px-4 py-3 text-left shadow-card">
              <span className="flex w-full items-center justify-between gap-2"><strong className="truncate text-[15px]" title={a.name}>{a.name}</strong><span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: a.color }} /></span>
              <span className={`text-[17px] font-extrabold tabular-nums ${a.balance < 0 ? "text-expense" : ""}`}>{formatMoney(a.balance, a.currency)}</span>
              <span className="text-xs text-muted">{a.txCount} transaction{a.txCount === 1 ? "" : "s"}</span>
            </button></li>
          ))}
          <li className="shrink-0"><button type="button" onClick={() => onGoto("accounts")} className="flex h-full min-w-[110px] flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line px-4 py-3 text-[13px] text-muted">
            <Plus size={18} /> Account
          </button></li>
        </ul>

        {budgets === null ? null : pinned.length > 0 ? (
          <div className="flex flex-col gap-4">
            {pinned.map((b) => {
              const first = b.categoryIds.length ? byId.get(b.categoryIds[0]) : undefined;
              return <BudgetPaceCard key={b.id} budget={b} color={first?.color ?? "var(--accent)"} today={today} currency={b.currency} />;
            })}
          </div>
        ) : (
          <button type="button" onClick={() => onGoto("budgets")} className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">No budgets yet. <span className="font-semibold text-accent">Add one</span></button>
        )}

        {cards.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((c) => c.kind === "goal" ? (
              <ProgressCard key={c.g.id} title={c.g.name} icon={c.g.icon} color={c.g.color} onOpen={() => onGoto("goals")}
                note={c.g.targetDate ? `By ${new Date(`${c.g.targetDate}T00:00:00`).toLocaleDateString(dateLocale(), { month: "short", year: "numeric" })}` : "Savings goal"}
                done={c.g.saved} total={Number(c.g.targetAmount)} currency={c.g.currency} doneClass="text-income" />
            ) : (
              <ProgressCard key={c.l.id} title={c.l.lender} icon="hand-coins" color="var(--expense)" onOpen={() => onGoto("loans")}
                note={c.l.monthlyPayment ? `${formatMoney(c.l.monthlyPayment, c.l.currency)}/month` : "Loan"}
                done={Math.max(0, (c.l.originalAmount ?? c.l.currentBalance) - c.l.currentBalance)} total={c.l.originalAmount ?? c.l.currentBalance} currency={c.l.currency} label="paid off" />
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile title="Upcoming" value={`${upcoming.length}`} note={upcoming.length ? `${formatMoney(sumIn(upcoming), cur)} in 30 days` : "Nothing due"} onOpen={() => onGoto("scheduled")} />
          <Tile title="Overdue" value={`${overdue.length}`} note={overdue.length ? formatMoney(sumIn(overdue), cur) : "Nothing late"} tone={overdue.length ? "text-expense" : ""} onOpen={() => onGoto("scheduled")} />
          <Tile title="Lent" value={formatMoney(lent.filter((o) => o.currency === cur).reduce((s, o) => s + o.outstanding, 0), cur)} note={lent.length ? `${people(lent)} owe${lent.length === 1 ? "s" : ""} you` : "Nothing owed to you"} tone="text-income" tint="bg-tint-mint" onOpen={() => onGoto("loans")} />
          <Tile title="Borrowed" value={formatMoney(borrowed.filter((o) => o.currency === cur).reduce((s, o) => s + o.outstanding, 0), cur)} note={borrowed.length ? `You owe ${people(borrowed)}` : "You owe no one"} tone="text-expense" tint="bg-tint-peach" onOpen={() => onGoto("loans")} />
        </div>
      </div>

      <div className="xl:sticky xl:top-4">
        <ActivityFeed transactions={transactions} today={today} onShowAll={() => onGoto("transactions")} />
      </div>
    </div>
  );
}

function ProgressCard({ title, icon, color, note, done, total, currency, label, doneClass = "", onOpen }: {
  title: string; icon: string; color: string; note: string; done: number; total: number; currency: string; label?: string; doneClass?: string; onOpen: () => void;
}) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (done / total) * 100)) : 0;
  return (
    <button type="button" onClick={onOpen} className="flex flex-col gap-2.5 rounded-card bg-surface p-5 text-left shadow-card" style={{ "--cat": color } as React.CSSProperties}>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0"><strong className="block truncate text-lg font-extrabold" title={title}>{title}</strong><span className="text-xs text-muted">{note}</span></span>
        <Chip icon={icon} color={color} size={44} round />
      </span>
      <span className="text-sm tabular-nums">
        <strong className={`text-lg ${doneClass}`}>{formatMoney(done, currency)}</strong> <span className="text-muted">/ {formatMoney(total, currency)}{label ? ` ${label}` : ""}</span>
      </span>
      <span className="relative h-5 overflow-hidden rounded-full bg-surface-strong" role="progressbar" aria-label={`${title}: ${Math.round(pct)}%`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <span className="cat-fill absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%` }} />
        <span className="absolute inset-0 text-center text-xs font-extrabold leading-5 tabular-nums">{Math.round(pct)}%</span>
      </span>
    </button>
  );
}

function Tile({ title, value, note, tone = "", tint = "bg-surface", onOpen }: { title: string; value: string; note: string; tone?: string; tint?: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`flex flex-col items-center rounded-card p-3.5 text-center shadow-card ${tint}`}>
      <span className="text-sm font-bold">{title}</span>
      <span className={`my-1 text-xl font-extrabold tabular-nums ${tone}`}>{value}</span>
      {/* On a tinted tile the note keeps the text colour: no grey on colour. */}
      <span className={`text-xs ${tint === "bg-surface" ? "text-muted" : "text-fg"}`}>{note}</span>
    </button>
  );
}
