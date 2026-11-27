"use client";

import { useEffect, useState } from "react";
import { expensesApi, formatMoney, type RemittanceDto } from "@/lib/expensesClient";
import { useFx, rateNote } from "@/lib/useFx";

const STATUS_OPTIONS = [["PLANNED", "Planned"], ["SENT", "Sent"], ["SETTLED", "Settled"], ["CANCELLED", "Cancelled"]] as const;
type Threshold = { id: string; baseCurrency: string; quoteCurrency: string; direction: string; rate: number };

export function RemittanceTab() {
  const [rows, setRows] = useState<RemittanceDto[] | null>(null);
  const [ytd, setYtd] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const fx = useFx();
  const [thresholds, setThresholds] = useState<Threshold[]>([]);
  const [thresholdRate, setThresholdRate] = useState("");
  const [form, setForm] = useState({ recipientAlias: "", sourceCurrency: "USD", destinationCurrency: "INR", sourceAmount: "", destinationAmount: "", feeAmount: "", status: "PLANNED" });
  async function load() { const result = await expensesApi.remittances(); if (result.data) { setRows(result.data.rows); setYtd(result.data.ytd); } else { setRows([]); setError(result.error ?? "Could not load remittances."); } }
  useEffect(() => { load(); }, []);
  useEffect(() => { fetch("/api/finance/fx-thresholds", { cache: "no-store" }).then((r) => r.ok ? r.json() : []).then(setThresholds).catch(() => setThresholds([])); }, []);
  async function addThreshold(event: React.FormEvent) {
    event.preventDefault();
    const rate = Number(thresholdRate);
    if (!Number.isFinite(rate) || rate <= 0) return;
    const response = await fetch("/api/finance/fx-thresholds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseCurrency: "USD", quoteCurrency: "INR", direction: "AT_OR_ABOVE", rate }) });
    if (response.ok) { const data = await response.json() as Threshold; setThresholdRate(""); setThresholds((current) => [data, ...current]); }
    else setError((await response.json().catch(() => null))?.error ?? "Couldn't save that rate target.");
  }
  // USD/INR from the cached rates (USD-based); null when there's no rate to compare with.
  const usdInr = fx ? (fx.base === "USD" ? fx.rates.INR : fx.rates.INR && fx.rates.USD ? fx.rates.INR / fx.rates.USD : undefined) : undefined;
  const reached = (t: Threshold) => (usdInr && t.baseCurrency === "USD" && t.quoteCurrency === "INR" ? (t.direction === "AT_OR_BELOW" ? usdInr <= t.rate : usdInr >= t.rate) : null);
  // Status changes and deletes go straight to the server, then the list (and the year's total) reloads.
  async function setStatus(id: string, status: string) {
    setError("");
    const response = await fetch("/api/finance/remittances", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) }).catch(() => null);
    if (!response?.ok) setError((await response?.json().catch(() => null))?.error ?? "Couldn't change the status.");
    load();
  }
  async function remove(row: RemittanceDto) {
    if (!window.confirm(`Delete the remittance to ${row.recipientAlias}?`)) return;
    setError("");
    const response = await fetch(`/api/finance/remittances?id=${encodeURIComponent(row.id)}`, { method: "DELETE" }).catch(() => null);
    // A 404 means it's already gone (say, a retry after a lost answer): the reload shows that.
    if (!response?.ok && response?.status !== 404) setError((await response?.json().catch(() => null))?.error ?? "Couldn't delete that record.");
    load();
  }
  async function removeThreshold(id: string) {
    const response = await fetch(`/api/finance/fx-thresholds?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) setThresholds((current) => current.filter((t) => t.id !== id));
    else setError("Couldn't remove that rate target.");
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const result = await expensesApi.createRemittance({ ...form, sourceAmount: Number(form.sourceAmount), destinationAmount: Number(form.destinationAmount), feeAmount: Number(form.feeAmount || 0) });
    if (result.error) { setError(result.error); return; }
    setForm({ ...form, recipientAlias: "", sourceAmount: "", destinationAmount: "", feeAmount: "" });
    load();
  }
  return <div className="flex flex-col gap-5">
    <section className="rounded-card bg-surface p-5 shadow-card">
      <h2 className="text-lg font-semibold">Send money home · manual tracking</h2>
      <p className="mt-1 text-sm text-muted">Tracking only. Sarvix never sends funds or connects to a provider.</p>
      <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold">Recipient<input required value={form.recipientAlias} onChange={(e) => setForm({ ...form, recipientAlias: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /></label>
        <label className="text-sm font-semibold">From amount<input required inputMode="decimal" value={form.sourceAmount} onChange={(e) => setForm({ ...form, sourceAmount: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /></label>
        <label className="text-sm font-semibold">To amount<input required inputMode="decimal" value={form.destinationAmount} onChange={(e) => setForm({ ...form, destinationAmount: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /></label>
        <label className="text-sm font-semibold">Fee<input inputMode="decimal" value={form.feeAmount} onChange={(e) => setForm({ ...form, feeAmount: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /></label>
        <label className="text-sm font-semibold">From currency<select value={form.sourceCurrency} onChange={(e) => setForm({ ...form, sourceCurrency: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3"><option>USD</option><option>INR</option></select></label>
        <label className="text-sm font-semibold">To currency<select value={form.destinationCurrency} onChange={(e) => setForm({ ...form, destinationCurrency: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3"><option>INR</option><option>USD</option></select></label>
        <label className="text-sm font-semibold">Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 h-11 w-full rounded-card bg-surface-muted px-3"><option value="PLANNED">Planned</option><option value="SENT">Sent</option><option value="SETTLED">Settled</option><option value="CANCELLED">Cancelled</option></select></label>
        <button type="submit" className="h-11 self-end rounded-full bg-accent px-4 font-semibold text-on-accent">Save tracking record</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-expense">{error}</p>}
    </section>
    <section aria-label="Remittance history" className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-3"><h2 className="mr-auto text-lg font-semibold">Year to date</h2>{Object.entries(ytd).map(([currency, amount]) => <span key={currency} className="rounded-full bg-surface-muted px-3 py-1 text-sm font-semibold">{formatMoney(amount, currency)} sent + fees</span>)}</div>
      {rows === null ? <p className="mt-4 text-sm text-muted">Loading…</p> : !rows.length ? <p className="mt-4 text-sm text-muted">No manual remittance records yet.</p> : <ul className="mt-4 flex flex-col gap-2">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-muted px-3 py-3 text-sm"><span className="min-w-0 flex-1"><strong>{row.recipientAlias}</strong></span><select aria-label={`Status of ${row.recipientAlias}`} value={row.status} onChange={(e) => setStatus(row.id, e.target.value)} className="h-9 rounded-xl bg-surface px-2 text-sm">{STATUS_OPTIONS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select><span className="tabular-nums">{formatMoney(row.sourceAmount, row.sourceCurrency)} → {formatMoney(row.destinationAmount, row.destinationCurrency)}</span><span className="text-xs text-muted">Rate {row.effectiveRate?.toFixed(4) ?? "—"}</span><button type="button" onClick={() => remove(row)} className="hit rounded-full px-3 py-1.5 text-xs font-semibold text-expense hover:bg-surface">Delete</button></li>)}</ul>}
    </section>
    <section aria-label="Exchange rate monitoring" className="rounded-card bg-surface p-5 shadow-card">
      <h2 className="text-lg font-semibold">USD/INR rate monitor</h2>
      {fx ? <p className="mt-1 text-sm text-muted">{rateNote(fx)}{fx.stale ? " · stale rate" : " · current cached rate"}</p> : <p className="mt-1 text-sm text-muted">No rate available; add a manual rate to the remittance record.</p>}
      <form onSubmit={addThreshold} className="mt-3 flex flex-wrap items-end gap-2"><label className="text-sm font-semibold">Target USD/INR rate (at least)<input required inputMode="decimal" value={thresholdRate} onChange={(event) => setThresholdRate(event.target.value)} className="mt-1 h-10 rounded-xl bg-surface-muted px-3 outline-none focus:ring-2 focus:ring-accent" /></label><button type="submit" className="h-10 rounded-full bg-container px-4 text-sm font-bold text-on-container">Save threshold</button></form>
      {thresholds.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{thresholds.map((threshold) => <li key={threshold.id} className="flex items-center gap-1 rounded-full bg-surface-muted py-1 pl-3 pr-1 text-xs font-semibold">{threshold.baseCurrency}/{threshold.quoteCurrency} ≥ {threshold.rate}{reached(threshold) === null ? "" : reached(threshold) ? " · reached" : " · not yet"}<button type="button" onClick={() => removeThreshold(threshold.id)} aria-label={`Remove the ${threshold.rate} target`} className="hit grid h-6 w-6 place-items-center rounded-full hover:bg-surface">×</button></li>)}</ul>}
      <p className="mt-2 text-xs text-muted">Checked against the rate above when this page opens; Sarvix doesn&apos;t send rate alerts.</p>
    </section>
  </div>;
}
