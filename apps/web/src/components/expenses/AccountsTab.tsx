"use client";

import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency } from "@/lib/expensesClient";
import { ACCOUNT_KINDS, ACCOUNT_KIND_LABEL, CURRENCIES, type AccountDto } from "@/lib/expensesTypes";
import { ExpenseIcon, ICON_KEYS, PALETTE } from "@/lib/expenseIcons";
import { uploadFiles } from "@/lib/uploadClient";
import { Chip } from "./Chip";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { Amount } from "@/components/ui/Amount";

const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent";

// Live figures per account from the month's summary (ADR 0019); an account outside the currency in view has none.
export type AccountLive = { balance: number; txCount: number; inThisMonth: number; outThisMonth: number };

// Budget › Accounts, Cashew's way: a card per account with its live balance, transaction count and this month's money
// in and out; edit, archive and logo as before.
export function AccountsTab({ accounts, live, onChanged }: { accounts: AccountDto[]; live: Map<string, AccountLive>; onChanged: () => void }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const totalsByCurrency = new Map<Currency, number>();
  for (const a of accounts) if (!a.archived) totalsByCurrency.set(a.currency as Currency, (totalsByCurrency.get(a.currency as Currency) ?? 0) + (live.get(a.id)?.balance ?? Number(a.openingBalance)));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-5">
          {[...totalsByCurrency.entries()].map(([currency, total]) => (
            <div key={currency}><p className="text-xs text-muted">Total in {currency}</p><p className={`text-2xl font-extrabold tabular-nums ${total < 0 ? "text-expense" : ""}`}>{formatMoney(total, currency)}</p></div>
          ))}
        </div>
        <p className="text-xs text-muted">Balances come from your own entries; nothing connects to a bank.</p>
      </div>
      {adding && <div className="rounded-card bg-surface p-5 shadow-card"><AccountForm onDone={() => { setAdding(false); onChanged(); }} onCancel={() => setAdding(false)} /></div>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {accounts.map((a) => {
          const l = live.get(a.id);
          return editingId === a.id ? (
            <li key={a.id} className="rounded-card bg-surface p-5 shadow-card sm:col-span-2 xl:col-span-3"><AccountForm account={a} onDone={() => { setEditingId(null); onChanged(); }} onCancel={() => setEditingId(null)} /></li>
          ) : (
            <li key={a.id} data-search-id={a.id} className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
              <div className="flex items-start gap-3">
                {a.logoUrl ? <Chip icon={a.icon} color={a.color} logoUrl={a.logoUrl} size={44} round /> : <MerchantAvatar name={a.name} size={44} otherwise={<Chip icon={a.icon} color={a.color} size={44} round />} />}
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-extrabold" title={a.name}>{a.name}</h3>
                  <p className="text-xs text-muted">{ACCOUNT_KIND_LABEL[a.kind as keyof typeof ACCOUNT_KIND_LABEL]} · {a.currency}{a.archived ? " · archived" : ""}</p>
                </div>
                <button onClick={() => setEditingId(a.id)} aria-label={`Edit ${a.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-fg"><Pencil size={15} /></button>
                <DeleteAccountButton account={a} onDone={onChanged} />
              </div>
              <div>
                <p className={`text-2xl font-extrabold tabular-nums ${(l?.balance ?? 0) < 0 ? "text-expense" : ""}`}>{formatMoney(l?.balance ?? Number(a.openingBalance), a.currency as Currency)}</p>
                <p className="text-xs text-muted">{l ? `${l.txCount} transaction${l.txCount === 1 ? "" : "s"}` : "Opening balance (switch the currency to see more)"}</p>
              </div>
              {l && (
                <div className="flex gap-4 text-sm">
                  <span className="flex flex-col"><span className="text-xs text-muted">In this month</span><Amount direction="in">{formatMoney(l.inThisMonth, a.currency as Currency)}</Amount></span>
                  <span className="flex flex-col"><span className="text-xs text-muted">Out this month</span><Amount direction="out">{formatMoney(l.outThisMonth, a.currency as Currency)}</Amount></span>
                </div>
              )}
            </li>
          );
        })}
        {!adding && (
          <li><button type="button" onClick={() => setAdding(true)} className="flex h-full min-h-[148px] w-full flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line text-sm font-semibold text-muted hover:text-fg"><Plus size={20} /> Add account</button></li>
        )}
      </ul>
    </div>
  );
}

function DeleteAccountButton({ account, onDone }: { account: AccountDto; onDone: () => void }) {
  const [error, setError] = useState("");
  async function remove() {
    if (!window.confirm(`Delete "${account.name}"?`)) return;
    const { error: err } = await expensesApi.deleteAccount(account.id);
    if (err) { setError(err); window.alert(err); return; }
    onDone();
  }
  return <><button onClick={remove} aria-label={`Delete ${account.name}`} className="hit rounded-full p-2 text-muted hover:bg-surface-muted hover:text-expense"><Trash2 size={15} /></button>{error && <span className="sr-only">{error}</span>}</>;
}

function AccountForm({ account, onDone, onCancel }: { account?: AccountDto; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState(account?.kind ?? "DEBIT");
  const [currency, setCurrency] = useState(account?.currency ?? "USD");
  const [openingBalance, setOpeningBalance] = useState(account ? String(account.openingBalance) : "0");
  const [icon, setIcon] = useState(account?.icon ?? "");
  const [color, setColor] = useState(account?.color ?? "");
  const [logoUrl, setLogoUrl] = useState(account?.logoUrl ?? null);
  const [logoFileId, setLogoFileId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function uploadLogo(file: File) {
    // Saved in Files › Documents › Spending, not in the Photos gallery.
    const up = await uploadFiles([file], { folder: MODULE_FOLDERS.expenses, shelf: "DOCUMENT" });
    if (up.ok && up.files[0]) { setLogoFileId(up.files[0].id); setLogoUrl(`/api/files/${up.files[0].id}`); }
    else setError(up.ok ? "Logo upload failed" : up.error);
  }

  async function save() {
    setSaving(true); setError("");
    const body = { name, kind, currency, openingBalance: Number(openingBalance) || 0, ...(icon ? { icon } : {}), ...(color ? { color } : {}), ...(logoFileId ? { logoFileId } : {}) };
    const { error: err } = account ? await expensesApi.updateAccount(account.id, body) : await expensesApi.createAccount(body);
    setSaving(false);
    if (err) { setError(err); return; }
    onDone();
  }

  return (
    <div className="mb-3 rounded-2xl border border-accent/30 bg-surface-muted p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-gray-500">Name<input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Type<select value={kind} onChange={(e) => setKind(e.target.value as any)} className={inputClass}>{ACCOUNT_KINDS.map((k) => <option key={k} value={k}>{ACCOUNT_KIND_LABEL[k]}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Currency<select value={currency} onChange={(e) => setCurrency(e.target.value as any)} className={inputClass}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Opening balance<input type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} className={inputClass} /></label>
      </div>

      <p className="mb-1 mt-3 text-xs text-gray-500">Colour</p>
      <div className="mb-2 flex flex-wrap gap-1.5">{PALETTE.map((hex) => <button key={hex} type="button" onClick={() => setColor(hex)} aria-label={hex} className={`h-6 w-6 rounded-lg border-2 ${color === hex ? "border-gray-500" : "border-transparent"}`} style={{ background: hex }} />)}</div>

      <p className="mb-1 text-xs text-gray-500">Icon</p>
      <div className="mb-3 grid max-h-32 grid-cols-8 gap-1.5 overflow-y-auto rounded-lg border border-surface-muted bg-surface p-2 sm:grid-cols-10">
        {ICON_KEYS.map((key) => <button key={key} type="button" onClick={() => setIcon(key)} className={`flex h-8 items-center justify-center rounded-lg ${icon === key ? "bg-accent text-on-accent" : "text-gray-500 hover:bg-surface-muted"}`}><ExpenseIcon name={key} size={16} /></button>)}
      </div>

      <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-surface-muted p-2.5 text-xs text-gray-500 hover:border-accent hover:text-accent">
        <Upload size={14} /> {logoUrl ? "Replace uploaded logo" : "Upload a real logo (optional)"}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
      </label>

      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button onClick={save} disabled={saving || !name} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
        <button onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-surface">Cancel</button>
      </div>
    </div>
  );
}
