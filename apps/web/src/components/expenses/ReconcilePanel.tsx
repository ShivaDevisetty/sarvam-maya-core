"use client";

import { useCallback, useEffect, useState } from "react";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import type { AccountDto } from "@/lib/expensesTypes";

// Statement reconciliation (B4) inside an account's card: type the statement's closing balance and date, see Sarvix's
// balance on that date and the difference, with same-amount transactions near the date that could explain it. A
// period is confirmed only at zero difference; a confirmed one shows "Needs review" once an earlier transaction moves
// its balance, and can be reopened. Nothing here changes a transaction (/api/expenses/reconciliations).
type Candidate = { id: string; type: string; description: string; amount: number; date: string; afterStatement: boolean };
type Check = { periodEnd: string; statementBalance: number; appBalance: number; difference: number; candidates: Candidate[] };
type Period = { id: string; periodEnd: string; statementBalance: number; appBalance: number; appBalanceNow: number; needsReview: boolean };

const field = "h-10 w-full rounded-card bg-surface-muted px-3 text-sm outline-none focus:ring-2 focus:ring-accent";
const asDay = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric", year: "numeric" });

export function ReconcilePanel({ account, onClose }: { account: AccountDto; onClose: () => void }) {
  const card = account.kind === "CREDIT";
  const [periodEnd, setPeriodEnd] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [balance, setBalance] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [history, setHistory] = useState<Period[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const money = (value: number) => formatMoney(value, account.currency);

  const load = useCallback(async () => {
    const response = await fetch(`/api/expenses/reconciliations?accountId=${encodeURIComponent(account.id)}`, { cache: "no-store" }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setHistory(response?.ok ? body.history : []);
  }, [account.id]);
  useEffect(() => { void load(); }, [load]);

  async function send(confirm: boolean) {
    const statementBalance = Number(balance.replace(/,/g, ""));
    if (!/^-?\d+(\.\d{1,2})?$/.test(balance.replace(/,/g, "").trim())) return setError("Enter the statement's closing balance, like 42310 or 42310.50.");
    setBusy(true);
    setError("");
    const response = await fetch("/api/expenses/reconciliations", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: account.id, periodEnd, statementBalance, confirm }),
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setBusy(false);
    if (!response) return setError("No connection. Nothing was saved: try again.");
    if (body?.difference !== undefined) setCheck(body);
    if (!response.ok) return setError(body?.error ?? "Couldn't check this statement.");
    if (confirm) await load();
  }

  async function reopen(id: string) {
    const response = await fetch(`/api/expenses/reconciliations?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) return setError("Couldn't reopen that period. Try again.");
    await load();
  }

  const matches = check !== null && check.difference === 0 && check.periodEnd === periodEnd;
  return (
    <section aria-label={`Reconcile ${account.name}`} className="flex flex-col gap-3 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Reconcile with a statement</h4>
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-fg">Close</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold">Statement date
          <input type="date" value={periodEnd} max={new Date().toLocaleDateString("en-CA")} onChange={(e) => { setPeriodEnd(e.target.value); setCheck(null); }} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold">{card ? `Amount owed on the statement (${account.currency})` : `Closing balance on the statement (${account.currency})`}
          <input inputMode="decimal" value={balance} onChange={(e) => { setBalance(e.target.value); setCheck(null); }} placeholder="0.00" className={`${field} tabular-nums`} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !balance} onClick={() => send(false)} className="h-10 rounded-full bg-surface-muted px-4 text-sm font-semibold disabled:opacity-60">{busy ? "Working…" : "Check"}</button>
        {matches && <button type="button" disabled={busy} onClick={() => send(true)} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-60">Confirm reconciled</button>}
      </div>
      {check && check.periodEnd === periodEnd && (
        <div className={`rounded-2xl p-3 text-sm ${check.difference === 0 ? "bg-tint-mint" : "bg-tint-peach"}`}>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt>Statement</dt><dd className="text-right tabular-nums">{money(check.statementBalance)}</dd>
            <dt>Sarvix on {asDay(check.periodEnd)}</dt><dd className="text-right tabular-nums">{money(check.appBalance)}</dd>
            <dt className="font-semibold">Difference</dt><dd className="text-right font-semibold tabular-nums">{money(check.difference)}</dd>
          </dl>
          <p className="mt-2 text-xs">{check.difference === 0 ? "They match. Confirm to record this statement period as reconciled." : "Nothing changes on its own: add, edit or remove the transaction that's different in Transactions, then check again."}</p>
          {check.candidates.length > 0 && (
            <ul aria-label="Transactions that could explain the difference" className="mt-2 flex flex-col gap-1 text-xs">
              {check.candidates.map((c) => <li key={c.id} className="flex gap-2"><span className="min-w-0 flex-1 truncate" title={c.description}>{c.description} · {asDay(c.date)}{c.afterStatement ? " · after the statement date" : ""}</span><span className="shrink-0 tabular-nums">{money(c.amount)}</span></li>)}
            </ul>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-expense">{error}</p>}
      {history && history.length > 0 && (
        <ul aria-label="Reconciled periods" className="flex flex-col gap-1.5 text-xs">
          {history.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-surface-muted px-3 py-2">
              <span className="min-w-0 flex-1">{asDay(p.periodEnd)} · {money(p.statementBalance)}{p.needsReview ? <span className="font-semibold text-expense"> · Needs review: Sarvix now shows {money(p.appBalanceNow)}</span> : <span className="text-income"> · Reconciled</span>}</span>
              <button type="button" onClick={() => reopen(p.id)} className="shrink-0 rounded-full px-2 py-1 font-semibold hover:bg-surface">Reopen</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
