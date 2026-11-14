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

const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent";

export function AccountsTab({ accounts, onChanged }: { accounts: AccountDto[]; onChanged: () => void }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const totalsByCurrency = new Map<Currency, number>();
  for (const a of accounts) totalsByCurrency.set(a.currency as Currency, (totalsByCurrency.get(a.currency as Currency) ?? 0) + Number(a.openingBalance));

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Paid from</h2>
          <button onClick={() => setAdding((v) => !v)} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:opacity-90"><Plus size={13} /> Add account</button>
        </div>
        <p className="mb-3 text-xs text-gray-500">Balances are computed entirely from your manual entries — nothing syncs with a bank.</p>
        {adding && <AccountForm onDone={() => { setAdding(false); onChanged(); }} onCancel={() => setAdding(false)} />}
        {accounts.length === 0 && !adding ? <p className="text-sm text-gray-500">No accounts yet.</p> : (
          <table className="w-full border-collapse text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-gray-500"><th className="pb-2 font-semibold">Account</th><th className="pb-2 font-semibold">Currency</th><th className="pb-2 text-right font-semibold">Opening balance</th><th /></tr></thead>
            <tbody>
              {accounts.map((a) => editingId === a.id ? (
                <tr key={a.id}><td colSpan={4}><AccountForm account={a} onDone={() => { setEditingId(null); onChanged(); }} onCancel={() => setEditingId(null)} /></td></tr>
              ) : (
                <tr key={a.id} data-search-id={a.id} className="border-t border-surface-muted">
                  <td className="py-2.5"><div className="flex items-center gap-3">{a.logoUrl ? <Chip icon={a.icon} color={a.color} logoUrl={a.logoUrl} size={32} /> : <MerchantAvatar name={a.name} size={32} otherwise={<Chip icon={a.icon} color={a.color} size={32} />} />}<div><p className="font-medium">{a.name}{a.archived && <span className="ml-1.5 text-xs text-gray-400">(archived)</span>}</p><p className="text-xs text-gray-500">{ACCOUNT_KIND_LABEL[a.kind as keyof typeof ACCOUNT_KIND_LABEL]}</p></div></div></td>
                  <td className="py-2.5">{a.currency}</td>
                  <td className="py-2.5 text-right">{formatMoney(Number(a.openingBalance), a.currency as Currency)}</td>
                  <td className="py-2.5 text-right"><div className="flex justify-end gap-1"><button onClick={() => setEditingId(a.id)} aria-label={`Edit ${a.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-accent"><Pencil size={15} /></button><DeleteAccountButton account={a} onDone={onChanged} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-card">
        <h2 className="mb-2 text-sm font-semibold">Net position</h2>
        <p className="mb-3 text-xs text-gray-500">Totals below are opening balances only, grouped by currency, never converted or summed together. Live balances (including transactions) are computed automatically and shown on Overview.</p>
        <div className="flex flex-wrap gap-4">
          {[...totalsByCurrency.entries()].map(([currency, total]) => <div key={currency}><p className="text-xs text-gray-500">{currency}</p><p className="text-lg font-semibold">{formatMoney(total, currency)}</p></div>)}
          {totalsByCurrency.size === 0 && <p className="text-sm text-gray-500">No accounts yet.</p>}
        </div>
      </div>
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
  return <><button onClick={remove} aria-label={`Delete ${account.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={15} /></button>{error && <span className="sr-only">{error}</span>}</>;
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
