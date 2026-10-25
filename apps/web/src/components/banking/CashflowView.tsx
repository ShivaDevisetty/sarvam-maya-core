"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formSlide, listContainer, listItem } from "@/lib/motion";
import { CASHFLOW_URGENCY, formatMoney, type CashflowStatus, type Row } from "@/lib/bankingSections";
import { AppIcon } from "@/components/icons/AppIcon";
import type { CurrencyView } from "./BankingOverview";
import { dateLocale } from "@/lib/displayState";

type Direction = "RECEIVABLE" | "PAYABLE";
const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const SYMBOL: Record<string, string> = { USD: "$", INR: "₹" };
const today = () => new Date().toLocaleDateString("en-CA");

const COLUMNS: Record<Direction, { title: string; sub: string; icon: "receive" | "send"; tone: string; bar: string; chip: string }> = {
  RECEIVABLE: { title: "Receivables", sub: "Money owed to me", icon: "receive", tone: "text-emerald-700", bar: "#00b37e", chip: "linear-gradient(140deg, #4ee8ca, #019c80)" },
  PAYABLE: { title: "Payables", sub: "Money I owe", icon: "send", tone: "text-red-600", bar: "#ff6b2c", chip: "linear-gradient(140deg, #ff9152, #e04a05)" },
};

function statusPill(row: Row) {
  const status = row.status as CashflowStatus;
  if (status === "SETTLED") return { text: "Settled", cls: "bg-emerald-100 text-emerald-800" };
  if (status === "OVERDUE") return { text: `${Math.abs(row.days)}d overdue`, cls: "bg-red-100 text-red-700" };
  if (status === "PARTIAL") return { text: "Part paid", cls: "bg-amber-100 text-amber-800" };
  if (status === "DUE_SOON") return { text: row.days === 0 ? "Due today" : `Due in ${row.days}d`, cls: "bg-amber-100 text-amber-800" };
  return { text: row.dueDate ? `Due ${new Date(row.dueDate).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", timeZone: "UTC" })}` : "Open", cls: "bg-surface-muted text-gray-500" };
}

export function CashflowView({ currency }: { currency: CurrencyView }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<Direction | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [paying, setPaying] = useState<Row | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function load() {
    const response = await fetch("/api/banking/cashflow");
    if (response.ok) setRows(await response.json());
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const currencies = currency === "ALL" ? ["USD", "INR"] : [currency];

  async function remove(row: Row) {
    if (!window.confirm(`Delete the entry for ${row.person}? Its payment history goes too.`)) return;
    const response = await fetch(`/api/banking/cashflow?id=${row.id}`, { method: "DELETE" });
    if (response.ok) setRows((current) => current.filter((r) => r.id !== row.id));
  }

  async function removePayment(row: Row, paymentId: string) {
    if (!window.confirm("Remove this payment?")) return;
    const response = await fetch(`/api/banking/cashflow/${row.id}/payments/${paymentId}`, { method: "DELETE" });
    if (response.ok) { const fresh = await response.json(); setRows((current) => current.map((r) => (r.id === row.id ? fresh : r))); }
  }

  if (loading) return <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading…</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-gray-500">Informal money between you and other people. Recording a repayment here does not create a transaction.</p>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {(["RECEIVABLE", "PAYABLE"] as Direction[]).map((direction) => {
          const col = COLUMNS[direction];
          const list = rows.filter((r) => r.direction === direction && currencies.includes(r.currency ?? ""))
            .sort((a, b) => CASHFLOW_URGENCY[a.status as CashflowStatus] - CASHFLOW_URGENCY[b.status as CashflowStatus] || (a.days ?? 9999) - (b.days ?? 9999));
          return (
            <section key={direction} className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md" style={{ background: col.chip }}><AppIcon name={col.icon} size={19} /></span>
                  <div><h2 className="text-base font-semibold">{col.title}</h2><p className="text-xs text-gray-500">{col.sub}</p></div>
                </div>
                <button onClick={() => { setEditing(null); setAdding(direction); }} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:opacity-90"><AppIcon name="add" size={13} /> Add</button>
              </div>

              {currencies.map((cu) => {
                const inCur = rows.filter((r) => r.direction === direction && r.currency === cu);
                if (!inCur.length) return null;
                const total = inCur.reduce((s, r) => s + r.amount, 0), settled = inCur.reduce((s, r) => s + r.settled, 0), outstanding = total - settled;
                return (
                  <div key={cu} className="mb-3 rounded-2xl bg-surface-muted p-3">
                    <div className="flex items-baseline justify-between"><span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Outstanding · {SYMBOL[cu]} {cu}</span><span className={`text-xl font-semibold tabular-nums ${col.tone}`}>{formatMoney(outstanding, cu)}</span></div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-glass/70"><div className="anim-grow h-2 rounded-full" style={{ width: `${total ? (settled / total) * 100 : 0}%`, background: col.bar }} /></div>
                    <p className="mt-1 text-xs text-gray-500">{formatMoney(settled, cu)} cleared of {formatMoney(total, cu)} · {inCur.filter((r) => r.outstanding > 0).length} open</p>
                  </div>
                );
              })}

              <AnimatePresence initial={false}>
                {(adding === direction || (editing && editing.direction === direction)) && (
                  <motion.div {...formSlide} className="overflow-hidden">
                    <EntryForm direction={direction} entry={editing} defaultCurrency={currency === "INR" ? "INR" : "USD"} onCancel={() => { setAdding(null); setEditing(null); }} onSaved={() => { setAdding(null); setEditing(null); load(); }} />
                  </motion.div>
                )}
              </AnimatePresence>

              {list.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Nothing here.</p> : (
                <motion.ul variants={listContainer} initial="initial" animate="animate" className="flex flex-col gap-3">
                  {list.map((row) => {
                    const pill = statusPill(row);
                    const settled = row.status === "SETTLED", overdue = row.status === "OVERDUE";
                    return (
                      <motion.li key={row.id} variants={listItem} className={`rounded-2xl border p-4 ${overdue ? "border-red-200 bg-red-50" : "border-surface-muted bg-surface"} ${settled ? "opacity-60" : ""}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className={`truncate font-semibold ${settled ? "line-through" : ""}`}>{row.person}</p>
                            {row.description && <p className="truncate text-xs text-gray-500">{row.description}</p>}
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${pill.cls}`}>{pill.text}</span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-3">
                          <div>
                            <p className={`text-2xl font-semibold tabular-nums tracking-tight ${settled ? "line-through" : col.tone}`}>{formatMoney(row.outstanding, row.currency)} <span className="text-xs font-semibold text-gray-500">{row.currency}</span></p>
                            {row.settled > 0 && !settled && <p className="text-xs text-gray-500">of {formatMoney(row.amount, row.currency)}</p>}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {!settled && <button onClick={() => setPaying(row)} className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-on-accent hover:opacity-90">Record payment</button>}
                            <button onClick={() => setOpen(open === row.id ? null : row.id)} aria-label={`Payment history for ${row.person}`} aria-expanded={open === row.id} className={`rounded-lg p-1.5 hover:bg-surface-muted ${open === row.id ? "text-accent" : "text-gray-500"}`}><AppIcon name="clock" size={16} /></button>
                            <button onClick={() => { setAdding(null); setEditing(row); }} aria-label={`Edit ${row.person}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-accent"><AppIcon name="edit" size={16} /></button>
                            <button onClick={() => remove(row)} aria-label={`Delete ${row.person}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-red-600"><AppIcon name="delete" size={16} /></button>
                          </div>
                        </div>
                        <AnimatePresence initial={false}>
                          {open === row.id && (
                            <motion.div {...formSlide} className="overflow-hidden">
                              <div className="mt-3 border-t border-surface-muted pt-3 text-sm">
                                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">Payment history</p>
                                {row.payments.length === 0 ? <p className="text-xs text-gray-500">No payments yet.</p> : row.payments.map((p: { id: string; amount: number; paidOn: string; note: string | null }) => (
                                  <div key={p.id} className="flex items-center justify-between gap-2 py-1">
                                    <span className="text-gray-500">{new Date(p.paidOn).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}{p.note && ` · ${p.note}`}</span>
                                    <span className="flex items-center gap-1"><span className="font-medium tabular-nums">{formatMoney(p.amount, row.currency)}</span><button onClick={() => removePayment(row, p.id)} aria-label="Remove payment" className="rounded p-1 text-gray-500 hover:text-red-600"><AppIcon name="close" size={13} /></button></span>
                                  </div>
                                ))}
                                {row.notes && <p className="mt-2 text-xs text-gray-500">{row.notes}</p>}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.li>
                    );
                  })}
                </motion.ul>
              )}
            </section>
          );
        })}
      </div>

      {paying && <PaymentDialog entry={paying} onClose={() => setPaying(null)} onSaved={(fresh) => { setRows((current) => current.map((r) => (r.id === fresh.id ? fresh : r))); setPaying(null); }} />}
    </div>
  );
}

function EntryForm({ direction, entry, defaultCurrency, onCancel, onSaved }: { direction: Direction; entry: Row | null; defaultCurrency: "USD" | "INR"; onCancel: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ person: entry?.person ?? "", description: entry?.description ?? "", amount: entry ? String(entry.amount) : "", currency: entry?.currency ?? defaultCurrency, dueDate: entry?.dueDate ? String(entry.dueDate).slice(0, 10) : "", notes: entry?.notes ?? "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    const response = await fetch("/api/banking/cashflow", { method: entry ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(entry ? { id: entry.id } : {}), direction, ...form }) });
    setSaving(false);
    if (!response.ok) { setError((await response.json().catch(() => null))?.error ?? "Could not save"); return; }
    onSaved();
  }

  return (
    <form onSubmit={save} className="mb-4 rounded-2xl border border-accent/30 bg-surface-muted p-4">
      <p className="mb-3 text-sm font-semibold">{entry ? "Edit entry" : direction === "RECEIVABLE" ? "Someone owes me" : "I owe someone"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-gray-500">Person *<input required maxLength={120} value={form.person} onChange={set("person")} className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">What it was for<input maxLength={120} value={form.description} onChange={set("description")} className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Full amount *<input required type="number" step="0.01" min="0.01" value={form.amount} onChange={set("amount")} className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Currency<select value={form.currency} onChange={set("currency")} className={inputClass}><option value="USD">$ USD</option><option value="INR">{"₹"} INR</option></select></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Due date<input type="date" value={form.dueDate} onChange={set("dueDate")} className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">Notes<input maxLength={1000} value={form.notes} onChange={set("notes")} className={inputClass} /></label>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-surface">Cancel</button>
      </div>
    </form>
  );
}

// Pre-filled with the outstanding amount, so settling in full is two clicks.
function PaymentDialog({ entry, onClose, onSaved }: { entry: Row; onClose: () => void; onSaved: (fresh: Row) => void }) {
  const [amount, setAmount] = useState(String(entry.outstanding));
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    const response = await fetch(`/api/banking/cashflow/${entry.id}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: Number(amount), paidOn, note }) });
    const data = await response.json().catch(() => null);
    setSaving(false);
    if (!response.ok) { setError(data?.error ?? "Could not record the payment"); return; }
    onSaved(data);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 backdrop-blur-sm" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-label={`Record payment for ${entry.person}`} onSubmit={save} onClick={(e) => e.stopPropagation()} className="liquid-glass w-full max-w-sm rounded-card p-6">
        <p className="text-base font-semibold">Record payment</p>
        <p className="mb-4 text-xs text-gray-500">{entry.person} · {formatMoney(entry.outstanding, entry.currency)} outstanding</p>
        <label className="mb-3 flex flex-col gap-1 text-xs text-gray-500">Amount ({entry.currency})<input autoFocus required type="number" step="0.01" min="0.01" max={entry.outstanding} value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} /></label>
        <label className="mb-3 flex flex-col gap-1 text-xs text-gray-500">Paid on<input required type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} /></label>
        <label className="mb-3 flex flex-col gap-1 text-xs text-gray-500">Note (optional)<input maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="UPI, cash, Venmo" className={inputClass} /></label>
        {error && <p className="mb-3 text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-surface">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save payment"}</button>
        </div>
      </form>
    </div>
  );
}
