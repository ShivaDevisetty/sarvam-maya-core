"use client";

import { useMemo, useState } from "react";
import { Check, Pencil, Receipt, Search, Trash2, X } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency } from "@/lib/expensesClient";
import { CURRENCIES, FREQUENCIES, FREQUENCY_LABEL, type AccountDto, type CategoryDto, type TransactionDto } from "@/lib/expensesTypes";
import { Chip } from "./Chip";
import { dayLabel } from "@/components/budget/ActivityFeed";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { DigitalReceiptDrawer } from "./DigitalReceiptDrawer";
import { Amount } from "@/components/ui/Amount";

const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent";

export function TransactionsTab({
  transactions, accounts, categories, budgetOverspend, onChanged,
}: {
  transactions: TransactionDto[]; accounts: AccountDto[]; categories: CategoryDto[]; budgetOverspend: Set<string>; onChanged: () => void;
}) {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [receiptTx, setReceiptTx] = useState<TransactionDto | null>(null);
  const today = new Date().toLocaleDateString("en-CA"); // the list renders after mount, in the browser's day

  const filtered = useMemo(() => transactions.filter((t) => {
    if (categoryId && t.categoryId !== categoryId) return false;
    if (accountId && t.accountId !== accountId && t.toAccountId !== accountId) return false;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      if (!(t.description.toLowerCase().includes(needle) || (t.merchant ?? "").toLowerCase().includes(needle) || t.tags.some((tag) => tag.toLowerCase().includes(needle)))) return false;
    }
    return true;
  }), [transactions, categoryId, accountId, q]);

  const groups = useMemo(() => {
    const byDay = new Map<string, TransactionDto[]>();
    for (const t of filtered) { const list = byDay.get(t.date) ?? []; list.push(t); byDay.set(t.date, list); }
    return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  async function remove(id: string) {
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    const { error } = await expensesApi.deleteTransaction(id);
    if (!error) onChanged();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <label className="flex h-11 min-w-[160px] flex-1 items-center gap-2 rounded-full bg-surface-muted px-4">
          <Search size={16} className="shrink-0 text-muted" />
          <span className="sr-only">Search</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search description, merchant, tags" className="w-full bg-transparent text-base outline-none lg:text-sm" />
        </label>
        <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-11 max-w-[200px] rounded-full bg-surface-muted px-4 text-base lg:text-sm"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="h-11 max-w-[200px] rounded-full bg-surface-muted px-4 text-base lg:text-sm"><option value="">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
      </div>

      {groups.length === 0 ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">No transactions match.</p> : (
        <div className="rounded-card bg-surface p-3 shadow-card sm:p-4">
          {groups.map(([date, rows]) => {
            const net = rows.reduce((sum, t) => sum + (t.type === "INCOME" ? Number(t.amount) : t.type === "EXPENSE" ? -Number(t.amount) : 0), 0);
            return (
              <div key={date}>
                <div className="flex justify-between px-2 pb-1 pt-3 text-[13px] font-semibold text-muted">
                  <h3>{dayLabel(date.slice(0, 10), today)}</h3>
                  {net === 0 ? <span>—</span> : <Amount direction={net > 0 ? "in" : "out"} className="font-medium">{formatMoney(Math.abs(net), (rows[0].currency as Currency))}</Amount>}
                </div>
                {rows.map((t) => editingId === t.id ? (
                  <EditRow key={t.id} tx={t} accounts={accounts} categories={categories} onCancel={() => setEditingId(null)} onSaved={() => { setEditingId(null); onChanged(); }} />
                ) : (
                  <Row 
                    key={t.id} 
                    tx={t} 
                    overBudget={t.categoryId ? budgetOverspend.has(t.categoryId) : false} 
                    onEdit={() => setEditingId(t.id)} 
                    onDelete={() => remove(t.id)} 
                    onReceipt={() => setReceiptTx(t)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}

      {receiptTx && (
        <DigitalReceiptDrawer
          transaction={receiptTx}
          account={accounts.find((a) => a.id === receiptTx.accountId)}
          category={categories.find((c) => c.id === receiptTx.categoryId)}
          onClose={() => setReceiptTx(null)}
        />
      )}
    </div>
  );
}

function Row({ 
  tx, 
  overBudget, 
  onEdit, 
  onDelete, 
  onReceipt 
}: { 
  tx: TransactionDto; 
  overBudget: boolean; 
  onEdit: () => void; 
  onDelete: () => void; 
  onReceipt: () => void;
}) {
  return (
    <div data-search-id={tx.id} className={`flex items-center gap-3 rounded-2xl px-2 py-2 ${overBudget ? "bg-expense/10" : ""}`}>
      {/* A known brand shows its logo; anything else keeps its category's picture. */}
      <MerchantAvatar name={tx.merchant || tx.description} size={40} otherwise={<Chip icon={tx.category?.icon ?? "repeat"} color={tx.category?.color ?? "var(--muted)"} size={40} round />} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={tx.description}>{tx.description}{tx.tags.map((tag) => <span key={tag} className="ms-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">{tag}</span>)}{overBudget && <span className="ms-1.5 rounded-full bg-expense/15 px-2 py-0.5 text-[10px] font-semibold text-expense">over budget</span>}</p>
        <p className="truncate text-xs text-muted">{[tx.category?.name ?? (tx.type === "TRANSFER" ? "Transfer" : ""), tx.account?.name, tx.merchant, tx.paymentMethod, tx.paymentApp].filter(Boolean).join(" · ")}{tx.type === "TRANSFER" && tx.toAccount && ` → ${tx.toAccount.name}`}</p>
      </div>
      <Amount direction={tx.type === "INCOME" ? "in" : tx.type === "EXPENSE" ? "out" : null} className={`shrink-0 text-sm ${tx.type === "TRANSFER" ? "text-muted" : ""}`}>{formatMoney(Number(tx.amount), tx.currency as Currency)}</Amount>
      <button data-search-open onClick={onReceipt} aria-label={`View digital receipt for ${tx.description}`} title="View digital receipt" className="hit rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-fg"><Receipt size={15} /></button>
      <button onClick={onEdit} aria-label={`Edit ${tx.description}`} className="hit rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-fg"><Pencil size={15} /></button>
      <button onClick={onDelete} aria-label={`Delete ${tx.description}`} className="hit rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-expense"><Trash2 size={15} /></button>
    </div>
  );
}

function EditRow({ tx, accounts, categories, onCancel, onSaved }: { tx: TransactionDto; accounts: AccountDto[]; categories: CategoryDto[]; onCancel: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    type: tx.type, description: tx.description, merchant: tx.merchant ?? "", categoryId: tx.categoryId ?? "", currency: tx.currency,
    amount: tx.amount, date: tx.date, accountId: tx.accountId, toAccountId: tx.toAccountId ?? "", tags: tx.tags.join(", "), notes: tx.notes ?? "",
    isRecurring: tx.isRecurring, frequency: tx.frequency ?? "MONTH", recurringEnds: tx.recurringEnds ?? "",
    paymentMethod: tx.paymentMethod ?? "", paymentApp: tx.paymentApp ?? "", paymentRef: "", removeRef: false,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const isTransfer = form.type === "TRANSFER";
  const availableCategories = categories.filter((c) => (form.type === "INCOME" ? c.isIncome : !c.isIncome));

  async function save() {
    setSaving(true); setError("");
    const { error: err } = await expensesApi.updateTransaction(tx.id, {
      type: form.type, description: form.description, merchant: form.merchant || null, categoryId: isTransfer ? null : form.categoryId || null,
      currency: form.currency, amount: Number(form.amount), date: form.date, accountId: form.accountId, toAccountId: isTransfer ? form.toAccountId || null : null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean), notes: form.notes || null,
      isRecurring: form.isRecurring, frequency: form.isRecurring ? form.frequency : null, recurringEnds: form.isRecurring ? form.recurringEnds || null : null,
      paymentMethod: form.paymentMethod.trim() || null, paymentApp: form.paymentApp.trim() || null,
      // Left blank the saved reference stays; it's never loaded into the form.
      ...(form.removeRef ? { paymentRef: null } : form.paymentRef.trim() ? { paymentRef: form.paymentRef.trim() } : {}),
    });
    setSaving(false);
    if (err) { setError(err); return; }
    onSaved();
  }

  return (
    <div className="my-1 rounded-2xl border border-accent/30 bg-surface-muted p-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" className={inputClass} />
        <input value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} placeholder="Merchant" className={inputClass} />
        <div className="flex gap-2"><select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as any })} className={inputClass}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select><input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount" className={inputClass} /></div>
        <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} />
        {isTransfer ? (
          <select value={form.toAccountId} onChange={(e) => setForm({ ...form, toAccountId: e.target.value })} className={inputClass}><option value="">To account</option>{accounts.filter((a) => a.id !== form.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        ) : (
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={inputClass}><option value="">Category</option>{availableCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        )}
        <select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })} className={inputClass}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Tags, comma separated" className={inputClass} />
        <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes" className={inputClass} />
        <input aria-label="Payment method" value={form.paymentMethod} maxLength={40} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} placeholder="Payment method" className={inputClass} />
        <input aria-label="Payment app" value={form.paymentApp} maxLength={40} onChange={(e) => setForm({ ...form, paymentApp: e.target.value })} placeholder="Payment app" className={inputClass} />
        <input aria-label="Payment reference" value={form.paymentRef} maxLength={64} disabled={form.removeRef} onChange={(e) => setForm({ ...form, paymentRef: e.target.value })} placeholder={tx.paymentRefHint ? `Reference ${tx.paymentRefHint} (blank keeps it)` : "Payment reference"} className={inputClass} />
        {tx.paymentRefHint && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.removeRef} onChange={(e) => setForm({ ...form, removeRef: e.target.checked })} /> Remove the reference</label>}
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })} /> Recurring
        {form.isRecurring && <select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as any })} className="rounded-lg border border-surface-muted bg-transparent px-2 py-1 text-xs">{FREQUENCIES.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}</select>}
      </label>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <div className="mt-2 flex justify-end gap-1">
        <button onClick={onCancel} aria-label="Cancel" className="rounded-lg border border-surface-muted p-1.5 text-gray-500 hover:bg-surface"><X size={15} /></button>
        <button onClick={save} disabled={saving} aria-label="Save" className="rounded-lg border border-surface-muted p-1.5 text-gray-500 hover:bg-emerald-600 hover:text-white disabled:opacity-60"><Check size={15} /></button>
      </div>
    </div>
  );
}
