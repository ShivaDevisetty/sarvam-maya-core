"use client";

import { useState } from "react";
import { ScanButton } from "@/components/ui/ScanButton";
import { AppIcon } from "@/components/icons/AppIcon";
import { ReceiptScannerModal } from "./ReceiptScannerModal";
import { BatchCsvImportModal } from "./BatchCsvImportModal";
import { dayFirstLocale, parseReceipt } from "@/lib/scan";
import { expensesApi } from "@/lib/expensesClient";
import { matchCategoryRule } from "@/lib/categoryRules";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { BrandAutocompleteInput } from "@/components/ui/BrandAutocompleteInput";
import { CURRENCIES, FREQUENCIES, FREQUENCY_LABEL, type AccountDto, type CategoryDto, type TxType } from "@/lib/expensesTypes";

const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const today = () => new Date().toISOString().slice(0, 10);

export function AddTransactionTab({ accounts, categories, onSaved, onImported }: { accounts: AccountDto[]; categories: CategoryDto[]; onImported: () => void; onSaved: (month: string, currency: "USD" | "INR") => void }) {
  const [type, setType] = useState<TxType>("EXPENSE");
  const [description, setDescription] = useState("");
  const [merchant, setMerchant] = useState("");
  const [merchantDomain, setMerchantDomain] = useState<string | null>(null); // a brand picked from the suggestions
  const [categoryId, setCategoryId] = useState("");
  const [currency, setCurrency] = useState<"USD" | "INR">("USD");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<(typeof FREQUENCIES)[number]>("MONTH");
  const [recurringEnds, setRecurringEnds] = useState("");
  const [error, setError] = useState("");
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ocrModalOpen, setOcrModalOpen] = useState(false);

  const isTransfer = type === "TRANSFER";
  const availableCategories = categories.filter((c) => (type === "INCOME" ? c.isIncome : !c.isIncome));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    const { error: err } = await expensesApi.createTransaction({
      type, description, merchant: merchant || null, categoryId: isTransfer ? null : categoryId || null,
      currency, amount: Number(amount), date, accountId, toAccountId: isTransfer ? toAccountId || null : null,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean), notes: notes || null,
      isRecurring, frequency: isRecurring ? frequency : null, recurringEnds: isRecurring ? recurringEnds || null : null,
    });
    setSaving(false);
    if (err) { setError(err); return; }
    setDescription(""); setMerchant(""); setMerchantDomain(null); setAmount(""); setTags(""); setNotes(""); setIsRecurring(false);
    onSaved(date.slice(0, 7), currency);
  }

  // Scan a receipt photo: fill amount, date, merchant and currency (read in the browser). You review, then Save.
  function applyReceipt(text: string) {
    const r = parseReceipt(text, dayFirstLocale());
    if (r.amount === null && !r.date && !r.merchant) return "Couldn't find a total, date or shop name. Try a flatter, closer photo.";
    setType("EXPENSE");
    if (r.amount !== null) setAmount(r.amount.toFixed(2));
    if (r.date) setDate(r.date);
    if (r.currency) setCurrency(r.currency);
    if (r.merchant) {
      setMerchant(r.merchant); setMerchantDomain(null);
      setDescription((current) => current || r.merchant!);
      const matched = matchCategoryRule(r.merchant, availableCategories);
      if (matched) setCategoryId(matched.categoryId);
    }
    return `Read: ${[r.merchant, r.amount !== null && `${r.currency === "INR" ? "₹" : r.currency === "USD" ? "$" : ""}${r.amount.toFixed(2)}`, r.date].filter(Boolean).join(" · ")}. Check before saving.`;
  }

  function onDescChange(val: string) {
    setDescription(val);
    if (!categoryId) {
      const matched = matchCategoryRule(val, availableCategories);
      if (matched) setCategoryId(matched.categoryId);
    }
  }

  function onMerchantChange(val: string) {
    setMerchant(val);
    if (!categoryId) {
      const matched = matchCategoryRule(val, availableCategories);
      if (matched) setCategoryId(matched.categoryId);
    }
  }

  function handleOcrApply(parsed: {
    amount: string;
    date: string;
    merchant: string;
    currency: "USD" | "INR";
    categoryId?: string;
  }) {
    setType("EXPENSE");
    if (parsed.amount) setAmount(parsed.amount);
    if (parsed.date) setDate(parsed.date);
    if (parsed.currency) setCurrency(parsed.currency);
    if (parsed.merchant) {
      setMerchant(parsed.merchant); setMerchantDomain(null);
      setDescription((current) => current || parsed.merchant);
    }
    if (parsed.categoryId) {
      setCategoryId(parsed.categoryId);
    }
  }

  if (accounts.length === 0) return <p className="rounded-card border border-dashed border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Add an account first, from the Accounts tab.</p>;

  return (
    <div className="max-w-lg">
      <form onSubmit={save} className="rounded-card border border-surface-muted bg-surface p-6 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Add transaction</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOcrModalOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-container px-3 py-1.5 text-xs font-semibold text-on-container shadow-sm transition hover:opacity-90"
              title="Open full in-browser WebAssembly OCR scanner"
            >
              <AppIcon name="scan" size={14} />
              <span>OCR Scan Receipt</span>
            </button>
            <ScanButton label="Quick Scan" onText={applyReceipt} className="py-1 text-xs" />
            <button
              type="button"
              onClick={() => setCsvModalOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-container px-3 py-1.5 text-xs font-semibold text-on-container"
              title="Import a bank or card statement"
            >
              <AppIcon name="upload" size={14} />
              <span>Import CSV</span>
            </button>
          </div>
        </div>
        <div className="mb-4 flex rounded-xl border border-surface-muted p-1">
          {(["EXPENSE", "INCOME", "TRANSFER"] as TxType[]).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={`flex-1 rounded-lg py-1.5 text-xs font-medium ${type === t ? "bg-accent text-on-accent" : "text-gray-500 hover:bg-surface-muted"}`}>{t[0] + t.slice(1).toLowerCase()}</button>
          ))}
        </div>

        {/* The brand's logo (or a letter) beside the description, changing as you type the description or merchant. */}
        {/* Outside the label, so the field's name stays just "Description". */}
        <div className="flex items-end gap-2.5">
          <MerchantAvatar name={merchant || description} domain={merchantDomain} fallback={description} size={40} className="mb-3" />
          <div className="min-w-0 flex-1"><Field label="Description"><input required value={description} onChange={(e) => onDescChange(e.target.value)} placeholder="Charger cable" className={inputClass} /></Field></div>
        </div>

        {isTransfer ? (
          <Field label="To account"><select required value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} className={inputClass}><option value="">Choose an account</option>{accounts.filter((a) => a.id !== accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        ) : (
          <Field label="Category"><select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}><option value="">Choose a category</option>{availableCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        )}

        <div className="mb-3 flex gap-2">
          <div className="w-24"><Field label="Currency"><select value={currency} onChange={(e) => setCurrency(e.target.value as any)} className={inputClass}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field></div>
          <div className="flex-1"><Field label="Amount"><input required type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputClass} /></Field></div>
        </div>

        <Field label="Date"><input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></Field>
        {/* The paying account's bank logo (or its letter), outside the label so the field keeps its name. */}
        <div className="flex items-end gap-2.5">
          <MerchantAvatar name={accounts.find((a) => a.id === accountId)?.name ?? ""} size={40} className="mb-3" />
          <div className="min-w-0 flex-1"><Field label="Account"><select required value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field></div>
        </div>
        {/* Brand suggestions while typing (ADR 0016); its label is outside the combobox so the field keeps its name. */}
        {!isTransfer && (
          <div className="mb-3 flex flex-col gap-1 text-sm">
            <label htmlFor="tx-merchant" className="text-xs text-muted">Merchant (optional)</label>
            <BrandAutocompleteInput id="tx-merchant" value={merchant} placeholder="Best Buy" className={inputClass}
              onChange={(text) => { setMerchantDomain(null); onMerchantChange(text); }}
              onPick={(brand) => { onMerchantChange(brand.name); setMerchantDomain(brand.domain); }} />
          </div>
        )}
        <Field label="Tags (optional)"><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="goa-trip, reimbursable" className={inputClass} /></Field>
        <Field label="Notes (optional)"><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} /></Field>

        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={isRecurring} onChange={(e) => setIsRecurring(e.target.checked)} /> Recurring</label>
        {isRecurring && (
          <div className="mb-3 flex gap-2">
            <div className="flex-1"><Field label="Every"><select value={frequency} onChange={(e) => setFrequency(e.target.value as any)} className={inputClass}>{FREQUENCIES.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}</select></Field></div>
            <div className="flex-1"><Field label="Ends (optional)"><input type="date" value={recurringEnds} onChange={(e) => setRecurringEnds(e.target.value)} className={inputClass} /></Field></div>
          </div>
        )}

        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save transaction"}</button>
      </form>

      {csvModalOpen && <BatchCsvImportModal onClose={() => setCsvModalOpen(false)} onImported={onImported} />}

      {ocrModalOpen && (
        <ReceiptScannerModal
          categories={categories}
          onClose={() => setOcrModalOpen(false)}
          onApply={handleOcrApply}
        />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="mb-3 flex flex-col gap-1 text-sm"><span className="text-xs text-gray-500">{label}</span>{children}</label>;
}
