"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Camera, Check, Copy, Eye, EyeOff, Info, Loader2, Pencil, RefreshCw, Trash2, X } from "@/components/icons/lucide";
import { SmartImage, isImage } from "@/components/files/FilePreview";
import { LookBadge } from "@/components/ui/LookBadge";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { dateLocale, hour12 } from "@/lib/displayState";
import { categoryOf, findingFor, RENEWING, travelReadyUntil, walletStatus, walletTip, WALLET_LABEL, type WalletStatus } from "@/lib/identityFindings";
import { IDENTITY_FOLDER } from "@/lib/identityTypes";
import { recordsHref } from "@/lib/moduleFolders";
import { fmtDate, masked, type Doc, type DocFields, type Proof } from "./types";

// My IDs as a wallet (Cashflow's shape): each document a card in the app's tints, stacked most urgent first; the picked
// one shows its number (Show, Copy), a validity bar from issued to expires with Today, its photos, a renewal tip and
// Mark renewing, Edit and Delete. Statuses are plain words (lib/identityFindings.ts walletStatus).
const TINT: Record<WalletStatus, string> = {
  expired: "bg-tint-pink", renewing: "bg-tint-peach", soon: "bg-tint-peach", travel: "bg-tint-yellow", nodate: "bg-tint-yellow", never: "bg-tint-lilac", valid: "bg-tint-mint",
};
const monthYear = (ymd: string) => (ymd ? new Date(`${ymd}T00:00`).toLocaleDateString(dateLocale(), { month: "short", year: "numeric" }) : "—");

export function StatusPill({ status }: { status: WalletStatus }) {
  return <span className={`shrink-0 whitespace-nowrap rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold ${status === "expired" ? "text-expense" : "text-fg"}`}>{WALLET_LABEL[status]}</span>;
}

// One card in the stack. `front`: the picked one, on top.
export function IdCard({ doc, today, front, onPick }: { doc: Doc; today: string; front: boolean; onPick: () => void }) {
  const status = walletStatus(doc, today);
  return (
    <button type="button" onClick={onPick} aria-pressed={front} aria-label={`${doc.identityType}: ${WALLET_LABEL[status]}`}
      className={`flex h-[200px] w-full flex-col gap-2.5 overflow-hidden rounded-card p-4 text-left shadow-card ${TINT[status]} ${front ? "ring-2 ring-accent" : ""}`}>
      <span className="flex w-full min-w-0 items-center gap-2.5">
        <LookBadge kind="id-type" lookKey={doc.identityType} name={doc.identityType} size={32} editable={false} />
        <strong className="min-w-0 flex-1 truncate text-[15.5px] font-extrabold" title={doc.identityType}>{doc.identityType}</strong>
        <StatusPill status={status} />
      </span>
      <span className="mt-1 flex flex-col gap-1">
        <span className="text-[11.5px] font-bold uppercase tracking-wider text-fg">{categoryOf(doc.identityType)}</span>
        <span className="font-mono text-lg tracking-wider">{masked(doc.idNumber)}</span>
      </span>
      <span className="mt-auto flex w-full items-end gap-6 text-xs">
        <span><span className="block text-fg">Issued</span><b className="text-[13px]">{monthYear(doc.issueDate)}</b></span>
        <span><span className="block text-fg">Expires</span><b className="text-[13px]">{doc.expiryKind === "date" ? monthYear(doc.expiryDate) : "Never"}</b></span>
        <span className="ml-auto text-fg">{doc.proofs.length ? `${doc.proofs.length} photo${doc.proofs.length === 1 ? "" : "s"}` : "No photo"}</span>
      </span>
    </button>
  );
}

// Issued to expires, with Today and (passports) the travel-ready date.
function ValidityBar({ doc, today }: { doc: Doc; today: string }) {
  if (doc.expiryKind !== "date" || !doc.issueDate || !doc.expiryDate || doc.expiryDate <= doc.issueDate) return null;
  const at = (ymd: string) => Math.min(100, Math.max(0, ((Date.parse(ymd) - Date.parse(doc.issueDate)) / (Date.parse(doc.expiryDate) - Date.parse(doc.issueDate))) * 100));
  const used = at(today), until = travelReadyUntil(doc), expired = today > doc.expiryDate;
  return (
    <div className="flex items-center gap-3 pb-6 pt-7 text-xs text-muted">
      <span className="shrink-0">{monthYear(doc.issueDate)}</span>
      <div className="relative h-5 flex-1 rounded-full bg-surface-strong" role="progressbar" aria-label={`${Math.round(used)}% of its validity used`} aria-valuenow={Math.round(used)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`absolute inset-y-0 left-0 rounded-full ${expired ? "bg-expense" : "bg-accent"}`} style={{ width: `${used}%` }} />
        <span aria-hidden className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-fg" style={{ left: `${used}%` }}>
          <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-fg px-1.5 py-0.5 text-[10px] font-bold text-surface">Today</span>
        </span>
        {until && (
          <span aria-hidden className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-fg/60" style={{ left: `${at(until)}%` }}>
            <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-bold text-fg">Travel-ready until</span>
          </span>
        )}
      </div>
      <span className="shrink-0">{monthYear(doc.expiryDate)}</span>
    </div>
  );
}

// The picked document: inline beside the stack on laptops, in a sheet on phones (`inSheet` adds the close button).
export function IdDetail({ doc, today, inSheet = false, onToggleRenewing, onEdit, onDelete, onAddProofs, onRemoveProof, onOpenProof }: {
  doc: Doc; today: string; inSheet?: boolean; onToggleRenewing: () => void; onEdit: () => void; onDelete: () => void;
  onAddProofs: (files: File[]) => Promise<void>; onRemoveProof: (proof: Proof) => void; onOpenProof: (index: number) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [history, setHistory] = useState<{ id: string; summary: string; createdAt: string }[] | null | "closed">("closed");
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { setRevealed(false); setHistory("closed"); }, [doc.id]);
  useEffect(() => { setHistory((h) => (h === "closed" ? h : null)); }, [doc.updatedAt, doc.reviewState]);
  useEffect(() => {
    if (history !== null || !doc.id) return;
    fetch(`/api/identity/${doc.id}/activity`).then((r) => (r.ok ? r.json() : { entries: [] })).then((d) => setHistory(d.entries)).catch(() => setHistory([]));
  }, [history, doc.id]);

  const f = findingFor(doc, today), status = walletStatus(doc, today), until = travelReadyUntil(doc);
  const renewing = doc.reviewState === RENEWING;
  async function copy() { try { await navigator.clipboard.writeText(doc.idNumber); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } }

  return (
    <article className={inSheet ? "" : "overflow-hidden rounded-card bg-surface shadow-card"} aria-label={doc.identityType}>
      <div className={`flex items-center gap-3 px-5 py-4 ${TINT[status]} ${inSheet ? "rounded-2xl" : ""}`}>
        <LookBadge kind="id-type" lookKey={doc.identityType} name={doc.identityType} size={48} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold [overflow-wrap:anywhere]">{doc.identityType}</h2>
          <p className="text-[13px]">{categoryOf(doc.identityType)}</p>
        </div>
        {inSheet && <SheetCloseButton className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-muted" />}
      </div>

      <div className={`flex flex-col gap-1 pb-5 pt-4 ${inSheet ? "" : "px-5"}`}>
        <div className="flex items-center gap-2 rounded-2xl bg-surface-muted px-3 py-2.5">
          <span className="min-w-0 flex-1 break-all font-mono text-base tracking-wider">{revealed ? doc.idNumber || "—" : masked(doc.idNumber)}</span>
          <button type="button" disabled={!doc.idNumber} onClick={() => setRevealed((v) => !v)} className="hit inline-flex h-8 items-center gap-1 rounded-full bg-surface px-3 text-xs font-bold disabled:opacity-50">{revealed ? <EyeOff size={14} /> : <Eye size={14} />}{revealed ? "Hide" : "Show"}</button>
          <button type="button" disabled={!doc.idNumber} onClick={copy} className="hit inline-flex h-8 items-center gap-1 rounded-full bg-surface px-3 text-xs font-bold disabled:opacity-50">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button>
        </div>

        <ValidityBar doc={doc} today={today} />

        <dl className="text-[13.5px]">
          <Row label="Status"><span className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${TINT[status]} ${status === "expired" ? "text-expense" : ""}`}>{WALLET_LABEL[status]}</span><span className="text-muted">{f.finding}</span></span></Row>
          <Row label="Issued">{fmtDate(doc.issueDate)}</Row>
          <Row label="Expires">{doc.expiryKind === "date" ? (doc.expiryDate ? fmtDate(doc.expiryDate) : <span className="text-muted">Not entered</span>) : "Never"}</Row>
          {until && <Row label="Travel-ready">{until > today ? `Until ${fmtDate(until)}` : <span><b>Not since {fmtDate(until)}</b> <span className="text-muted">(under 6 months left)</span></span>}</Row>}
          {doc.notes && <Row label="Notes"><span className="whitespace-pre-wrap">{doc.notes}</span></Row>}
        </dl>

        <p className="mt-1 flex gap-2 rounded-2xl bg-surface-muted px-3 py-2.5 text-[13px]"><Info size={16} className="mt-0.5 shrink-0 text-accent" /><span>{walletTip(doc, today)}</span></p>

        <div className="mt-2 flex flex-wrap gap-2">
          {doc.proofs.map((p, i) => (
            <div key={p.id} className="group relative h-[72px] w-[104px] overflow-hidden rounded-xl bg-surface-muted">
              <button type="button" className="h-full w-full" onClick={() => onOpenProof(i)} aria-label={`Open ${p.fileName}`}>
                {isImage(p) ? <SmartImage file={p} lazy thumb className="h-full w-full object-cover" fallback={<span className="grid h-full place-items-center text-xs">IMG</span>} /> : <span className="grid h-full place-items-center text-xs font-bold">PDF</span>}
              </button>
              <button type="button" onClick={() => onRemoveProof(p)} aria-label={`Unlink ${p.fileName}`} title="Remove from this document (stays in Files)"
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-fg/70 text-surface opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><X size={12} /></button>
            </div>
          ))}
          <button type="button" disabled={!doc.id || uploading} onClick={() => picker.current?.click()} title={`Saved to Files › Records › ${IDENTITY_FOLDER}`}
            className="grid h-[72px] w-[104px] place-items-center rounded-xl border-2 border-dashed border-line text-xs font-bold text-muted hover:text-fg disabled:opacity-50">
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <span className="flex flex-col items-center gap-1"><Camera size={18} />Add photo</span>}
          </button>
          <input ref={picker} type="file" multiple accept="image/*,.heic,.heif,application/pdf,.pdf" className="hidden" tabIndex={-1} aria-hidden
            onChange={async (e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (!files.length) return; setUploading(true); await onAddProofs(files); setUploading(false); }} />
        </div>
        <p className="text-xs text-muted">Photos and PDFs live in <Link href={recordsHref(IDENTITY_FOLDER)} className="font-semibold text-accent">Files › Records › {IDENTITY_FOLDER}</Link>.</p>

        <div className="mt-2 flex flex-wrap gap-2">
          {(status === "expired" || status === "soon" || status === "travel" || status === "renewing" || renewing) && (
            <button type="button" onClick={onToggleRenewing} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold">
              <RefreshCw size={14} /> {renewing ? "Not renewing" : "Mark renewing"}
            </button>
          )}
          <button type="button" onClick={onEdit} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold"><Pencil size={14} /> Edit</button>
          <button type="button" onClick={onDelete} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold text-expense"><Trash2 size={14} /> Delete</button>
        </div>

        <button type="button" aria-expanded={history !== "closed"} onClick={() => setHistory(history === "closed" ? null : "closed")} className="mt-1 inline-flex items-center gap-1.5 self-start py-1 text-[13px] font-bold text-muted hover:text-fg">
          <CalendarDays size={14} /> {history === "closed" ? "Show history" : "Hide history"}
        </button>
        {history !== "closed" && (
          history === null ? <p className="text-[13px] text-muted">Loading…</p>
            : !history.length ? <p className="text-[13px] text-muted">No changes recorded yet.</p>
            : <ul className="flex flex-col gap-1 text-[13px]">{history.map((a) => <li key={a.id} className="flex gap-3"><span className="shrink-0 tabular-nums text-muted">{new Date(a.createdAt).toLocaleString(dateLocale(), { hour12: hour12(), dateStyle: "medium", timeStyle: "short" })}</span><span className="min-w-0 [overflow-wrap:anywhere]">{a.summary}</span></li>)}</ul>
        )}
      </div>
    </article>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-3 border-t border-line py-2.5 first:border-t-0">
      <dt className="font-semibold text-muted">{label}</dt>
      <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

const INPUT = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent";

// Add or edit a document, as a sheet. Returns to the caller with the fields; a problem comes back as text.
export function IdForm({ doc, suggestions, nameTaken, onSave, onClose }: {
  doc: Doc; suggestions: string[]; nameTaken: (name: string, id: string | null) => boolean; onSave: (fields: DocFields) => Promise<string | null>; onClose: () => void;
}) {
  const [form, setForm] = useState<DocFields>({ identityType: doc.identityType, idNumber: doc.idNumber, issueDate: doc.issueDate, expiryDate: doc.expiryDate, expiryKind: doc.expiryKind, notes: doc.notes });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<DocFields>) => setForm((cur) => ({ ...cur, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify({ identityType: doc.identityType, idNumber: doc.idNumber, issueDate: doc.issueDate, expiryDate: doc.expiryDate, expiryKind: doc.expiryKind, notes: doc.notes });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const type = form.identityType.trim();
    if (!type) return setError("Give the document a name, e.g. Passport.");
    if (nameTaken(type, doc.id)) return setError(`You already have a “${type}”.`);
    if (form.expiryKind === "date" && form.issueDate && form.expiryDate && form.expiryDate < form.issueDate) return setError("The expiry date is before the issue date.");
    if (!form.idNumber.trim() && !form.issueDate && !form.expiryDate && form.expiryKind === "date") return setError("Add a number or a date before saving.");
    setBusy(true); setError("");
    const problem = await onSave({ ...form, identityType: type, idNumber: form.idNumber.trim(), notes: form.notes.trim() });
    setBusy(false);
    if (problem) setError(problem);
  }
  return (
    <Sheet label={doc.id ? `Edit ${doc.identityType}` : "Add a document"} onClose={onClose}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">{doc.id ? `Edit ${doc.identityType}` : "Add a document"}</h2>
        <SheetCloseButton className="hit grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-muted" />
      </div>
      <form className="flex flex-col gap-3" onSubmit={save}>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">Document
          <input className={INPUT} list="identity-suggestions" value={form.identityType} onChange={(e) => set({ identityType: e.target.value })} placeholder="e.g. Passport" maxLength={60} autoFocus required />
        </label>
        <datalist id="identity-suggestions">{suggestions.map((t) => <option key={t} value={t} />)}</datalist>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">Number
          <input className={`${INPUT} font-mono`} value={form.idNumber} onChange={(e) => set({ idNumber: e.target.value })} autoComplete="off" spellCheck={false} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">Issued<input className={INPUT} type="date" value={form.issueDate} onChange={(e) => set({ issueDate: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">Expires<input className={INPUT} type="date" disabled={form.expiryKind !== "date"} value={form.expiryKind === "date" ? form.expiryDate : ""} onChange={(e) => set({ expiryDate: e.target.value })} /></label>
        </div>
        <label className="flex items-center gap-2 self-start text-sm"><input type="checkbox" className="h-4 w-4" checked={form.expiryKind !== "date"} onChange={(e) => set(e.target.checked ? { expiryKind: "never", expiryDate: "" } : { expiryKind: "date" })} />It never expires</label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">Notes<textarea className={INPUT} rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} /></label>
        {error && <p role="alert" className="text-sm text-expense">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-on-accent disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />}{busy ? "Saving" : "Save"}</button>
          <button type="button" onClick={onClose} className="h-10 rounded-full px-4 text-sm font-semibold text-muted">Cancel</button>
        </div>
      </form>
    </Sheet>
  );
}
