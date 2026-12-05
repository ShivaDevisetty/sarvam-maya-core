"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/bankingSections";
import { formatAmount } from "@/lib/display";
import { currentDisplay, dateLocale } from "@/lib/displayState";
import { movable } from "@/lib/wealthCore";

// Wealth's links to Cashflow (ADR 0021): the old Transactions tab's rows moving over, Loans and Owed & lent opening in
// Cashflow › Loans, and the Cashflow accounts counted live.
type Live = { id: string; name: string; kind: string; currency: string; balance: number; owed: number; link: string | null; section: "accounts" | "cards" };
type Legacy = { rows: number; from: string | null; to: string | null; currencies: Record<string, number>; unsupported: string[]; left: { id: string; date: string; label: string; amount: number; currency: string }[]; categories: { name: string; income: boolean; rows: number; match: string | null }[] };
type CashflowAccount = { id: string; name: string; currency: string; archived: boolean };
const day = (key: string) => new Date(`${key}T00:00:00Z`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const count = (n: number) => formatAmount(n, "", currentDisplay(), { decimals: 0 }); // 2,318 or 2.318, per display settings
const getJson = async <T,>(url: string): Promise<T | null> => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// While the old table still has rows: where the USD and INR ones go, one button to move them, and the rows in other
// currencies (Cashflow keeps USD and INR) listed to delete.
export function LegacyMoveCard() {
  const [legacy, setLegacy] = useState<Legacy | null>(null);
  const [accounts, setAccounts] = useState<CashflowAccount[]>([]);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(() => { getJson<Legacy>("/api/banking/legacy-transactions").then(setLegacy); }, []);
  useEffect(() => {
    load();
    getJson<CashflowAccount[]>("/api/expenses/accounts").then((rows) => setAccounts((rows ?? []).filter((a) => !a.archived)));
  }, [load]);
  useEffect(() => {
    if (!legacy) return;
    // || not ??: a currency first seen before the accounts arrived holds "", which the first matching account replaces.
    setPick((current) => Object.fromEntries(Object.keys(legacy.currencies).filter(movable).map((c) => [c, current[c] || accounts.find((a) => a.currency === c)?.id || ""])));
  }, [legacy, accounts]);
  if (!legacy || (legacy.rows === 0 && !done)) return null;
  if (legacy.rows === 0) return <p role="status" className="rounded-card bg-surface p-4 text-sm shadow-card"><b>✓ {done}</b> Wealth&apos;s Transactions tab is retired; they&apos;re in Cashflow › Transactions now.</p>;

  const currencies = Object.keys(legacy.currencies).filter(movable);
  const movableRows = currencies.reduce((n, c) => n + legacy.currencies[c], 0);
  const leftCount = legacy.rows - movableRows;
  const missing = currencies.filter((c) => !pick[c]);
  async function move() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/banking/legacy-transactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accounts: pick }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError(data?.error ?? (res ? "That didn't work. Nothing was moved; try again." : "No answer from the server. Reload to see whether they moved before trying again.")); return; }
    setDone(`Moved ${count(data.moved)} transaction${data.moved === 1 ? "" : "s"} into Cashflow.`);
    load();
  }
  async function remove(row: Legacy["left"][number]) {
    if (!window.confirm(`Delete "${row.label}" (${formatMoney(row.amount, row.currency)}, ${day(row.date)})? This can't be undone.`)) return;
    setError("");
    const res = await fetch(`/api/banking/transactions?id=${encodeURIComponent(row.id)}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) { setError("Couldn't delete that row; try again."); return; }
    load();
  }
  return (
    <section aria-label="Move Wealth's transactions" className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
      <h2 className="text-lg font-extrabold">Move Wealth&apos;s transactions to Cashflow</h2>
      {done && <p role="status" className="text-sm font-semibold">✓ {done}</p>}
      <p className="text-sm text-muted">
        Wealth&apos;s Transactions tab is retired: everyday spending lives in Cashflow. Its <b className="text-fg">{count(legacy.rows)} row{legacy.rows === 1 ? "" : "s"}</b>
        {legacy.from && legacy.to ? ` (${day(legacy.from)} to ${day(legacy.to)})` : ""} move there first, so nothing is lost.
      </p>
      {movableRows > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              {currencies.map((c) => (
                <label key={c} className="flex flex-col gap-1.5 text-[13px] text-muted">{count(legacy.currencies[c])} {c} row{legacy.currencies[c] === 1 ? "" : "s"} into
                  <select value={pick[c] ?? ""} onChange={(e) => setPick({ ...pick, [c]: e.target.value })} className="h-11 w-full rounded-2xl bg-surface-muted px-3 text-fg outline-none focus:ring-2 focus:ring-accent">
                    <option value="">Pick a Cashflow account</option>
                    {accounts.filter((a) => a.currency === c).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="text-[13px] text-muted">Categories, matched by name
              <ul className="mt-1.5 divide-y divide-line rounded-2xl bg-surface-muted px-3">
                {legacy.categories.slice(0, 12).map((g) => (
                  <li key={`${g.income}${g.name}`} className="flex justify-between gap-2 py-1.5 text-xs">
                    <span className="min-w-0 truncate" title={g.name}>{g.name} <span>({count(g.rows)})</span></span>
                    <span className="min-w-0 max-w-[55%] truncate font-semibold text-fg" title={g.match ?? undefined}>→ {g.match ?? `new ${g.income ? "income" : "spending"} category`}</span>
                  </li>
                ))}
                {legacy.categories.length > 12 && <li className="py-1.5 text-xs">and {count(legacy.categories.length - 12)} more</li>}
              </ul>
            </div>
          </div>
          {currencies.some((c) => !accounts.some((a) => a.currency === c)) && (
            <p className="text-xs text-muted">No {currencies.filter((c) => !accounts.some((a) => a.currency === c)).join(" or ")} account in Cashflow yet: add one under <Link href="/budget?tab=accounts" className="font-bold text-accent underline">Cashflow › Accounts</Link>.</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={move} disabled={busy || missing.length > 0} className="h-11 rounded-full bg-accent px-5 text-sm font-bold text-on-accent disabled:opacity-50">
              {busy ? "Moving…" : `Move ${count(movableRows)} row${movableRows === 1 ? "" : "s"}`}
            </button>
            <span className="text-xs text-muted">Each keeps its date, amount, merchant and note, all at once or none. Transfers and withdrawals arrive as spending, marked in their note.</span>
          </div>
        </>
      )}
      {leftCount > 0 && (
        <div className="flex flex-col gap-1.5 text-[13px] text-muted">
          <p>Cashflow keeps USD and INR, so {count(leftCount)} row{leftCount === 1 ? "" : "s"} in {legacy.unsupported.join(", ")} can&apos;t move. They stay here until you delete them{leftCount > legacy.left.length ? ` (the first ${count(legacy.left.length)} are listed)` : ""}.</p>
          <ul className="divide-y divide-line rounded-2xl bg-surface-muted px-3">
            {legacy.left.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-xs">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-fg" title={r.label}>{r.label}</span><span className="block">{day(r.date)}</span></span>
                <b className="shrink-0 tabular-nums text-fg">{formatMoney(r.amount, r.currency)}</b>
                <button type="button" onClick={() => remove(r)} aria-label={`Delete ${r.label}`} className="hit shrink-0 rounded-full px-3 py-1.5 font-bold text-expense hover:bg-surface">Delete</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-expense">{error}</p>}
    </section>
  );
}

// Loans and money between people live in Cashflow › Loans; Wealth shows what they add up to and links there.
export function LoansLinks({ currency }: { currency: string }) {
  const [loans, setLoans] = useState<{ currency: string; currentBalance: number }[] | null | false>(null);
  const [owed, setOwed] = useState<{ currency: string; direction: string; outstanding: number }[] | null | false>(null);
  useEffect(() => {
    getJson<{ currency: string; currentBalance: number }[]>("/api/banking/loans").then((r) => setLoans(r ?? false));
    getJson<{ currency: string; direction: string; outstanding: number }[]>("/api/banking/cashflow").then((r) => setOwed(r ?? false));
  }, []);
  const inView = (c: string) => currency === "ALL" || c === currency;
  const total = (rows: { currency: string; amount: number }[]) => {
    const t = new Map<string, number>();
    for (const r of rows) if (inView(r.currency)) t.set(r.currency, (t.get(r.currency) ?? 0) + r.amount);
    const parts = [...t.entries()].filter(([, v]) => v > 0.004).map(([c, v]) => formatMoney(v, c));
    return parts.length ? parts.join(" · ") : "Nothing";
  };
  const row = (icon: string, title: string, value: string, note: string) => (
    <Link href="/budget?tab=loans" className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card hover:bg-surface-muted">
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tint-peach text-lg">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block text-base font-extrabold">{title}</span><span className="block text-sm tabular-nums">{value}</span><span className="block text-[11px] text-muted">{note}</span></span>
      <span className="shrink-0 text-sm font-bold text-accent">Open in Cashflow ›</span>
    </Link>
  );
  if (loans === false || owed === false) return <p role="alert" className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">Couldn&apos;t load your loans. <Link href="/budget?tab=loans" className="font-bold text-accent">Open Cashflow › Loans</Link></p>;
  if (!loans || !owed) return <p className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">Loading…</p>;
  const loanCount = loans.filter((l) => inView(l.currency)).length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">Loans and money between people are kept in Cashflow › Loans, with their payments, interest and proof. They count in Wealth&apos;s totals from there.</p>
      {row("🏦", "Bank loans", total(loans.map((l) => ({ currency: l.currency, amount: l.currentBalance }))), `${count(loanCount)} loan${loanCount === 1 ? "" : "s"} · balances follow their payments`)}
      {row("🤝", "Owed to you", total(owed.filter((o) => o.direction === "RECEIVABLE").map((o) => ({ currency: o.currency, amount: o.outstanding }))), "money people owe you")}
      {row("🤝", "You owe", total(owed.filter((o) => o.direction === "PAYABLE").map((o) => ({ currency: o.currency, amount: o.outstanding }))), "money you owe people")}
    </div>
  );
}

// Above Bank accounts and Credit cards: the Cashflow accounts counted live there.
export function LiveStrip({ section, currency }: { section: "accounts" | "cards"; currency: string }) {
  const [live, setLive] = useState<Live[] | null | false>(null);
  const load = useCallback(() => { getJson<Live[]>("/api/banking/live").then((r) => setLive(r ?? false)); }, []);
  useEffect(load, [load]);
  const rows = (live || []).filter((a) => a.section === section && (currency === "ALL" || a.currency === currency));
  return (
    <section aria-label="Live from Cashflow" className="rounded-card bg-surface p-4 shadow-card">
      <div className="mb-1 flex flex-wrap items-center gap-2"><h2 className="me-auto text-base font-extrabold">Live from Cashflow</h2><Link href="/budget?tab=accounts" className="text-[13px] font-semibold text-accent">Choose in Cashflow ›</Link></div>
      {live === null ? <p className="text-sm text-muted">Loading…</p> : live === false ? <p role="alert" className="text-sm text-expense">Couldn&apos;t load the live accounts; reload to try again.</p> : rows.length === 0 ? (
        <p className="text-sm text-muted">No Cashflow {section === "cards" ? "card" : "account"} is counted here yet. Switch on “Include in Wealth” on one in Cashflow › Accounts to count its live balance; the typed ones below still count.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold" title={a.name}>{a.name}</span><span className="block text-[11px] text-muted">{a.link ? "Replaces a typed record below" : "Counted on its own"}</span></span>
              <span className="shrink-0 rounded-full bg-container px-2.5 py-1 text-[11px] font-bold text-on-container">Live</span>
              <b className={`shrink-0 tabular-nums ${section === "cards" ? "text-expense" : ""}`}>{formatMoney(section === "cards" ? a.owed : a.balance, a.currency)}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
