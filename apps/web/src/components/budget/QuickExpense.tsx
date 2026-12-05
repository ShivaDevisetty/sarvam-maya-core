"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { CategoryPicker } from "@/components/ui/CategoryPicker";
import { exactMoney, expensesApi } from "@/lib/expensesClient";
import type { AccountDto, CategoryDto, TransactionDto } from "@/lib/expensesTypes";
import { appsFor, regionFor } from "@/lib/regionalPresets";

// Quick Expense (B3): money spent, in as few taps as possible. The amount has focus; the account (with its currency)
// and how it was paid show before Save and can be changed; merchant, note and reference are optional. Payment methods
// are the region's labels (the account holder's country, else the account's currency: lib/regionalPresets.ts). One save key per entry,
// so a double tap or a retry after a lost response saves once (/api/expenses/transactions). "Saved" shows only after
// the server has the transaction; a failed save keeps everything typed.
const LAST_ACCOUNT = "sarvix.quickExpense.account"; // this browser's last account, a convenience only
const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
const field = "h-11 w-full rounded-card bg-surface-muted px-3 text-sm outline-none focus:ring-2 focus:ring-accent";

export function QuickExpense({ accounts, categories, country = null, onClose, onSaved }: {
  accounts: AccountDto[]; categories: CategoryDto[]; country?: string | null; onClose: () => void; onSaved: (saved: TransactionDto) => void;
}) {
  const open = useMemo(() => accounts.filter((account) => !account.archived), [accounts]);
  const [accountId, setAccountId] = useState(() => {
    try {
      const last = localStorage.getItem(LAST_ACCOUNT);
      if (last && open.some((account) => account.id === last)) return last;
    } catch { /* storage blocked: the first account */ }
    return open[0]?.id ?? "";
  });
  const account = open.find((a) => a.id === accountId);
  const region = regionFor(account?.currency, country);
  const spending = useMemo(() => categories.filter((c) => !c.isIncome), [categories]);

  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [method, setMethod] = useState(region.methods[0]);
  const [otherMethod, setOtherMethod] = useState(false);
  const [app, setApp] = useState("");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [key, setKey] = useState(newKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false); // the session ended: the entry stays here until they sign in again
  const [saved, setSaved] = useState<TransactionDto | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // A different account can mean a different region: its methods, unless the user typed their own.
  useEffect(() => {
    if (!otherMethod && !region.methods.includes(method)) setMethod(region.methods[0]);
  }, [region, method, otherMethod]);
  const apps = appsFor(account?.currency, method, country);
  useEffect(() => { if (app && !apps.includes(app)) setApp(""); }, [apps, app]);

  const value = Number(amount.replace(/,/g, ""));
  const ready = Boolean(account) && Number.isFinite(value) && value > 0 && /^\d+(\.\d{1,2})?$/.test(amount.replace(/,/g, "")) && Boolean(categoryId);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving || !account) return;
    if (!ready) return setError(!categoryId ? "Choose a category." : "Enter an amount, like 450 or 25.50.");
    setSaving(true);
    setError("");
    setSignedOut(false);
    const category = spending.find((c) => c.id === categoryId);
    const result = await expensesApi.createTransaction({
      type: "EXPENSE", description: merchant.trim() || category?.name || "Expense", merchant: merchant.trim() || null,
      categoryId, currency: account.currency, amount: value, date: new Date().toLocaleDateString("en-CA"), accountId: account.id,
      tags: [], notes: note.trim() || null, paymentMethod: method.trim() || null, paymentApp: app || null, paymentRef: reference.trim() || null,
      clientKey: key,
    }).catch(() => ({ data: undefined, error: "No connection. Your entry is still here: try again.", status: 0 }));
    setSaving(false);
    if (result.status === 401) return setSignedOut(true);
    if (!result.data) return setError(result.error ?? "Couldn't save. Your entry is still here: try again.");
    try { localStorage.setItem(LAST_ACCOUNT, account.id); } catch { /* fine */ }
    setSaved(result.data);
    onSaved(result.data);
  }

  function another() {
    setSaved(null);
    setAmount("");
    setMerchant("");
    setNote("");
    setReference("");
    setKey(newKey());
    window.setTimeout(() => amountRef.current?.focus(), 0);
  }

  return (
    <Sheet label="Quick expense" onClose={onClose} dirty={!saving && Boolean(amount || merchant.trim() || note.trim() || reference.trim() || app.trim())}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Quick expense</h2>
        <SheetCloseButton className="grid h-9 w-9 place-items-center rounded-full bg-surface-muted" />
      </div>
      {saved ? (
        <div className="mt-4 flex flex-col gap-3" role="status">
          <div className="rounded-2xl bg-tint-mint p-4">
            <p className="text-sm font-semibold">Saved</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{exactMoney(Number(saved.amount), saved.currency)}</p>
            <p className="mt-1 text-xs">{saved.description} · {account?.name}{saved.paymentMethod ? ` · ${saved.paymentMethod}` : ""}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={another} className="h-11 flex-1 rounded-full bg-surface-muted text-sm font-semibold">Add another</button>
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-full bg-accent text-sm font-semibold text-on-accent">Done</button>
          </div>
        </div>
      ) : !open.length ? (
        <p className="mt-4 rounded-2xl bg-surface-muted p-4 text-sm">Add an account in Cashflow › Accounts first: every expense is paid from one.</p>
      ) : !spending.length ? (
        <p className="mt-4 rounded-2xl bg-surface-muted p-4 text-sm">Add a spending category in Cashflow › Transactions › Categories first: every expense is filed under one.</p>
      ) : (
        <form onSubmit={save} className="mt-4 flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 text-sm font-semibold">Amount
            <div className="flex items-center gap-2 rounded-card bg-surface-muted px-3 focus-within:ring-2 focus-within:ring-accent">
              <span className="text-lg text-muted" aria-hidden>{account?.currency}</span>
              <input ref={amountRef} autoFocus aria-label={`Amount in ${account?.currency ?? ""}`} inputMode="decimal" enterKeyHint="next" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="h-14 min-w-0 flex-1 bg-transparent text-2xl font-semibold tabular-nums outline-none" />
            </div>
          </label>
          <div className="flex flex-col gap-1 text-sm font-semibold">Category
            <CategoryPicker value={categoryId} onChange={(id) => setCategoryId(id)} categories={spending} required />
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">Paid from
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
              {open.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
            </select>
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Paid with</legend>
            <div className="flex flex-wrap gap-2">
              {region.methods.map((m) => (
                <button key={m} type="button" aria-pressed={!otherMethod && method === m} onClick={() => { setOtherMethod(false); setMethod(m); }} className={`h-9 rounded-full px-3 text-sm font-semibold ${!otherMethod && method === m ? "bg-accent text-on-accent" : "bg-surface-muted"}`}>{m}</button>
              ))}
              <button type="button" aria-pressed={otherMethod} onClick={() => { setOtherMethod(true); setMethod(""); }} className={`h-9 rounded-full px-3 text-sm font-semibold ${otherMethod ? "bg-accent text-on-accent" : "bg-surface-muted"}`}>Other</button>
            </div>
            {otherMethod && <input aria-label="Payment method" maxLength={40} value={method} onChange={(e) => setMethod(e.target.value)} placeholder="How you paid" className={field} />}
            {apps.length > 0 && (
              <select aria-label={`${method} app`} value={app} onChange={(e) => setApp(e.target.value)} className={field}>
                <option value="">{method} app (optional)</option>
                {apps.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
          </fieldset>
          <details className="rounded-2xl bg-surface-muted px-3 py-2 text-sm">
            <summary className="cursor-pointer font-semibold">Merchant, note, reference</summary>
            <div className="mt-2 flex flex-col gap-2 pb-1">
              <input aria-label="Merchant" maxLength={80} value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="Merchant (optional)" className={`${field} bg-surface`} />
              <input aria-label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={`${field} bg-surface`} />
              <input aria-label="Payment reference" maxLength={64} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Reference, like a UPI or SPEI reference (optional)" className={`${field} bg-surface`} />
            </div>
          </details>
          {signedOut && (
            <p role="alert" className="text-sm text-expense">
              Your session ended. Nothing was saved, and your entry is still here. <a href="/login" target="_blank" rel="noreferrer" className="font-semibold underline">Sign in again</a> in the new tab, then come back and press Save.
            </p>
          )}
          {error && <p role="alert" className="text-sm text-expense">{error}</p>}
          <button type="submit" disabled={saving} className="h-12 rounded-full bg-accent text-sm font-semibold text-on-accent disabled:opacity-60">
            {saving ? "Saving…" : ready ? `Save ${exactMoney(value, account!.currency)}` : "Save"}
          </button>
        </form>
      )}
    </Sheet>
  );
}
