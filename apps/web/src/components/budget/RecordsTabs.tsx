"use client";

import { useCallback, useEffect, useState } from "react";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import { SECTIONS } from "@/lib/bankingSections";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";
import { CashflowView } from "@/components/banking/CashflowView";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { Chip } from "@/components/expenses/Chip";
import { ProgressCard, Tile } from "./cards";

// Budget › Subscriptions, Scheduled and Loans in Cashew's look (ADR 0019): summary tiles and rows over the existing
// routes. Adding and editing stay in each section's own form (SectionView), folded under "Add or edit"; the rows load
// again when it's closed.
type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string };
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; recurring: string; paid: string };
type Loan = { id: string; lender: string; loanType: string; currency: string; originalAmount: number | null; currentBalance: number; monthlyPayment: number | null };
type Owed = { id: string; direction: "RECEIVABLE" | "PAYABLE"; currency: string; outstanding: number };

const PER_MONTH: Record<string, number> = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
const today = () => new Date().toLocaleDateString("en-CA");
const shortDate = (key: string) => new Date(`${key.slice(0, 10)}T00:00:00`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });

function useList<T>(url: string) {
  const [rows, setRows] = useState<T[] | null>(null);
  const load = useCallback(() => {
    fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setRows).catch(() => setRows([]));
  }, [url]);
  useEffect(load, [load]);
  return [rows, load] as const;
}

// The money in a list, per currency ("$31.98 · ₹499.00"), never mixed.
const perCurrency = (rows: { amount: number; currency: string }[]) => {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.currency, (totals.get(r.currency) ?? 0) + r.amount);
  return totals.size ? [...totals.entries()].map(([cur, total]) => formatMoney(total, cur)).join(" · ") : formatMoney(0, "USD");
};

function Manage({ label, onClosed, children }: { label: string; onClosed: () => void; children: React.ReactNode }) {
  return (
    // Not a card: the form inside draws its own cards, and cards don't nest.
    <details className="group" onToggle={(e) => { if (!(e.currentTarget as HTMLDetailsElement).open) onClosed(); }}>
      <summary className="inline-flex h-10 cursor-pointer list-none items-center rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container"><span className="group-open:hidden">+&nbsp;</span>{label}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Row({ name, sub, amount, currency, children }: { name: string; sub: string; amount: number; currency: string; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl px-2 py-2">
      <MerchantAvatar name={name} size={40} otherwise={<Chip icon="repeat" color="var(--accent)" size={40} round />} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={name}>{name}</p>
        <p className="truncate text-xs text-muted">{sub}</p>
      </div>
      <span className="shrink-0 text-sm font-bold tabular-nums">{formatMoney(amount, currency)}</span>
      {children}
    </li>
  );
}

export function SubscriptionsTab() {
  const [subs, reload] = useList<Sub>("/api/budget/subscriptions");
  const active = (subs ?? []).filter((s) => s.active === "true").sort((a, b) => a.nextRenewal.localeCompare(b.nextRenewal));
  const inactive = (subs ?? []).filter((s) => s.active !== "true");
  const monthly = active.map((s) => ({ amount: s.amount * (PER_MONTH[s.billingCycle] ?? 1), currency: s.currency }));
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tile title="Per month" value={perCurrency(monthly)} note={`${active.length} active`} />
        <Tile title="Per year" value={perCurrency(monthly.map((m) => ({ ...m, amount: m.amount * 12 })))} note="At today's prices" />
        <Tile title="Next renewal" value={active[0] ? shortDate(active[0].nextRenewal) : "None"} note={active[0]?.name ?? "Nothing active"} />
      </div>
      <section aria-label="Subscriptions" className="rounded-card bg-surface p-3 shadow-card">
        {subs === null ? <p className="p-6 text-center text-sm text-muted">Loading…</p>
          : !subs.length ? <p className="p-6 text-center text-sm text-muted">No subscriptions yet. Add one below.</p>
          : (
            <ul>
              {[...active, ...inactive].map((s) => (
                <Row key={s.id} name={s.name} amount={s.amount} currency={s.currency}
                  sub={s.active === "true" ? `${s.billingCycle.charAt(0).toUpperCase()}${s.billingCycle.slice(1)} · renews ${shortDate(s.nextRenewal)}` : "Paused"} />
              ))}
            </ul>
          )}
      </section>
      <Manage label="Add or edit subscriptions" onClosed={reload}><SectionView cfg={SUBSCRIPTION_SECTION} apiBase="/api/budget" docs={null} /></Manage>
    </div>
  );
}

export function ScheduledTab() {
  const [bills, reload] = useList<Bill>("/api/budget/scheduled");
  const [error, setError] = useState("");
  const now = today();
  const unpaid = (bills ?? []).filter((b) => b.paid !== "true").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = unpaid.filter((b) => b.dueDate.slice(0, 10) < now);
  const upcoming = unpaid.filter((b) => b.dueDate.slice(0, 10) >= now);
  const paid = (bills ?? []).filter((b) => b.paid === "true").sort((a, b) => b.dueDate.localeCompare(a.dueDate)).slice(0, 10);

  async function pay(bill: Bill) {
    setError("");
    const res = await fetch("/api/budget/scheduled", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: bill.id, paid: true }) }).catch(() => null);
    if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? `Couldn't mark ${bill.name} paid.`);
    reload();
  }

  const group = (title: string, rows: Bill[], canPay: boolean) => rows.length > 0 && (
    <div>
      <h3 className="px-2 pb-1 pt-3 text-[13px] font-semibold text-muted">{title}</h3>
      <ul>
        {rows.map((b) => (
          <Row key={b.id} name={b.name} amount={b.amount} currency={b.currency}
            sub={`${canPay && b.dueDate.slice(0, 10) < now ? "Was due" : canPay ? "Due" : "Paid, due"} ${shortDate(b.dueDate)}${b.recurring === "true" ? " · repeats" : ""}`}>
            {canPay && <button type="button" onClick={() => pay(b)} className="hit h-8 shrink-0 rounded-full bg-surface-muted px-3 text-xs font-bold text-fg hover:bg-container">Pay?</button>}
          </Row>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <Tile title="Overdue" value={`${overdue.length}`} note={overdue.length ? perCurrency(overdue) : "Nothing late"} tone={overdue.length ? "text-expense" : ""} />
        <Tile title="Upcoming" value={`${upcoming.length}`} note={upcoming.length ? perCurrency(upcoming) : "Nothing due"} />
      </div>
      {error && <p role="alert" className="text-sm text-expense">{error}</p>}
      <section aria-label="Scheduled bills" className="rounded-card bg-surface p-3 shadow-card">
        {bills === null ? <p className="p-6 text-center text-sm text-muted">Loading…</p>
          : !bills.length ? <p className="p-6 text-center text-sm text-muted">No scheduled bills yet. Add one below.</p>
          : <>{group("Overdue", overdue, true)}{group("Upcoming", upcoming, true)}{group("Paid", paid, false)}</>}
      </section>
      <Manage label="Add or edit scheduled bills" onClosed={reload}><SectionView cfg={SCHEDULED_SECTION} apiBase="/api/budget" docs={null} /></Manage>
    </div>
  );
}

export function LoansTab({ currency }: { currency: "USD" | "INR" | "ALL" }) {
  const [loans, reloadLoans] = useList<Loan>("/api/banking/loans");
  const [owed] = useList<Owed>("/api/banking/cashflow");
  const open = (owed ?? []).filter((o) => o.outstanding > 0);
  const sum = (dir: Owed["direction"]) => perCurrency(open.filter((o) => o.direction === dir).map((o) => ({ amount: o.outstanding, currency: o.currency })));
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tile title="Lent" value={sum("RECEIVABLE")} note="Owed to you" tone="text-income" tint="bg-tint-mint" />
        <Tile title="Borrowed" value={sum("PAYABLE")} note="You owe" tone="text-expense" tint="bg-tint-peach" />
        <Tile title="Loans left" value={perCurrency((loans ?? []).map((l) => ({ amount: l.currentBalance, currency: l.currency })))} note={`${(loans ?? []).length} loan${(loans ?? []).length === 1 ? "" : "s"}`} />
      </div>
      {(loans ?? []).length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(loans ?? []).map((l) => {
            const total = l.originalAmount ?? l.currentBalance;
            return (
              <ProgressCard key={l.id} title={l.lender} icon="hand-coins" color="var(--expense)" label="paid off" currency={l.currency}
                note={[l.loanType ? l.loanType[0].toUpperCase() + l.loanType.slice(1) : "", l.monthlyPayment ? `${formatMoney(l.monthlyPayment, l.currency)}/month` : ""].filter(Boolean).join(" · ")}
                done={Math.max(0, total - l.currentBalance)} total={total}
                footer={<span className="text-xs font-semibold tabular-nums text-muted">{formatMoney(l.currentBalance, l.currency)} left</span>} />
            );
          })}
        </div>
      )}
      <section aria-label="Owed and lent" className="flex flex-col gap-3">
        <h2 className="px-1 text-lg font-bold">Owed &amp; lent</h2>
        <CashflowView currency={currency} />
      </section>
      <Manage label="Add or edit long-term loans" onClosed={reloadLoans}><SectionView cfg={SECTIONS.loans} apiBase="/api/banking" docs={null} /></Manage>
    </div>
  );
}
