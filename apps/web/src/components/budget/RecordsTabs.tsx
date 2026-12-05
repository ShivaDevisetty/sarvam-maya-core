"use client";

import { useCallback, useEffect, useState } from "react";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION } from "@/lib/budgetSections";
import { SectionView } from "@/components/banking/SectionView";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { Chip } from "@/components/expenses/Chip";
import { Tile } from "./cards";

// Budget › Subscriptions and Scheduled in Sarvix's look (ADR 0019): summary tiles and rows over the existing
// routes. Adding and editing stay in each section's own form (SectionView), folded under "Add or edit"; the rows load
// again when it's closed.
type Sub = { id: string; name: string; amount: number; currency: string; billingCycle: string; nextRenewal: string; active: string; cancelBy: string | null; cancelUrl: string | null; lastUsedAt: string | null; usageNote: string | null };
type Charge = { id: string; amount: number; currency: string; chargedOn: string; confirmed: boolean };
type Bill = { id: string; name: string; amount: number; currency: string; dueDate: string; recurring: string; paid: string };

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

export function Manage({ label, onClosed, children }: { label: string; onClosed: () => void; children: React.ReactNode }) {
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
  const [charges, setCharges] = useState<Record<string, Charge[]>>({});
  const [selected, setSelected] = useState("");
  const active = (subs ?? []).filter((s) => s.active === "true").sort((a, b) => a.nextRenewal.localeCompare(b.nextRenewal));
  const inactive = (subs ?? []).filter((s) => s.active !== "true");
  const monthly = active.map((s) => ({ amount: s.amount * (PER_MONTH[s.billingCycle] ?? 1), currency: s.currency }));
  const selectedSub = (subs ?? []).find((s) => s.id === selected);
  async function refreshCharges(id: string) {
    const response = await fetch(`/api/budget/subscription-charges?subscriptionId=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (response.ok) { const data = await response.json() as Charge[]; setCharges((current) => ({ ...current, [id]: data })); }
  }
  // Inline fields for the selected subscription (no browser prompts); each action says how it went.
  const [usageNote, setUsageNote] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [chargeDate, setChargeDate] = useState(today());
  const [checkNote, setCheckNote] = useState("");
  function choose(id: string) {
    const sub = (subs ?? []).find((s) => s.id === id);
    setSelected(id); setCheckNote("");
    setUsageNote(sub?.usageNote ?? ""); setChargeAmount(sub ? String(sub.amount) : ""); setChargeDate(today());
    if (id) refreshCharges(id);
  }
  async function checkIn() {
    if (!selectedSub) return;
    const response = await fetch("/api/budget/subscriptions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedSub.id, lastUsedAt: today(), usageNote: usageNote.trim() }) }).catch(() => null);
    setCheckNote(response?.ok ? "Check-in saved." : "Couldn't save the check-in.");
    reload();
  }
  async function addCharge() {
    if (!selectedSub) return;
    const amount = Number(chargeAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !chargeDate) return setCheckNote("Enter the amount and date of the charge.");
    const response = await fetch("/api/budget/subscription-charges", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscriptionId: selectedSub.id, amount, currency: selectedSub.currency, chargedOn: chargeDate, confirmed: true }) }).catch(() => null);
    setCheckNote(response?.ok ? "Charge saved." : (await response?.json().catch(() => null))?.error ?? "Couldn't save the charge.");
    if (response?.ok) refreshCharges(selectedSub.id);
  }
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
                  sub={s.active === "true" ? `${s.billingCycle.charAt(0).toUpperCase()}${s.billingCycle.slice(1)} · renews ${shortDate(s.nextRenewal)}${s.cancelBy ? ` · cancel by ${shortDate(s.cancelBy)}` : ""}` : "Paused"}>
                  {s.cancelUrl && <a href={s.cancelUrl} target="_blank" rel="noreferrer" className="hit shrink-0 rounded-full bg-surface-muted px-3 py-2 text-xs font-bold">Cancel link</a>}
                </Row>
              ))}
            </ul>
          )}
      </section>
      <section aria-label="Subscription checks" className="rounded-card bg-surface p-5 shadow-card">
        <h2 className="text-lg font-semibold">Usage and actual charges</h2>
        <p className="mt-1 text-sm text-muted">Manual check-ins only; Sarvix never inspects another app’s usage.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select value={selected} onChange={(event) => choose(event.target.value)} aria-label="Subscription to check" className="h-10 rounded-xl bg-surface-muted px-3 text-sm"><option value="">Choose a subscription</option>{(subs ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </div>
        {selectedSub && <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
          <label className="text-sm font-semibold">Where you last used it (optional)<input value={usageNote} maxLength={500} onChange={(e) => setUsageNote(e.target.value)} className="mt-1 h-10 w-full rounded-xl bg-surface-muted px-3 font-normal outline-none focus:ring-2 focus:ring-accent" /></label>
          <label className="text-sm font-semibold">Actual charge<input value={chargeAmount} inputMode="decimal" onChange={(e) => setChargeAmount(e.target.value)} className="mt-1 h-10 w-full rounded-xl bg-surface-muted px-3 font-normal tabular-nums outline-none focus:ring-2 focus:ring-accent sm:w-28" /></label>
          <label className="text-sm font-semibold">Charged on<input type="date" value={chargeDate} onChange={(e) => setChargeDate(e.target.value)} className="mt-1 h-10 w-full rounded-xl bg-surface-muted px-3 font-normal outline-none focus:ring-2 focus:ring-accent" /></label>
        </div>}
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={!selectedSub} onClick={checkIn} className="h-10 rounded-full bg-surface-muted px-4 text-sm font-bold disabled:opacity-50">Record usage check-in</button>
          <button type="button" disabled={!selectedSub} onClick={addCharge} className="h-10 rounded-full bg-container px-4 text-sm font-bold text-on-container disabled:opacity-50">Add actual charge</button>
        </div>
        {checkNote && <p role="status" className="mt-2 text-sm">{checkNote}</p>}
        {selectedSub && <div className="mt-3 text-sm text-muted">{selectedSub.lastUsedAt ? `Last checked ${shortDate(selectedSub.lastUsedAt)}${selectedSub.usageNote ? ` · ${selectedSub.usageNote}` : ""}` : "No usage check-in yet; review whether to pause."}{(charges[selectedSub.id] ?? []).length > 1 && <span className="ms-2 text-expense">Latest price: {formatMoney((charges[selectedSub.id]![0].amount - charges[selectedSub.id]![1].amount), selectedSub.currency)} change vs previous</span>}</div>}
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
