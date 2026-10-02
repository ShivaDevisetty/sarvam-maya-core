"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { BookUser, Camera, Car, Check, Copy, Eye, EyeOff, FileText, Fingerprint, HeartPulse, IdCard, Landmark, Loader2, Plane, Save, ShieldCheck, Stamp, Trash2, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SmartImage, type StoredFile } from "@/components/files/FilePreview";
import { EXPIRING_SOON_DAYS, IDENTITY_FOLDER, type ExpiryKind } from "@/lib/identityTypes";

export type Proof = StoredFile;
export type DocRow = {
  key: string;
  savedId: string | null;
  identityType: string;
  idNumber: string;
  issueDate: string; // yyyy-mm-dd or ""
  expiryDate: string;
  expiryKind: ExpiryKind;
  proofs: Proof[];
};

// Status is worked out from the expiry, never typed: one less field to keep right.
export type DocStatus = { label: "Active" | "Expiring soon" | "Expired" | "Never expires" | "No expiry date"; tone: string; bar: string; detail: string };
const DAY = 86_400_000;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
function span(days: number) {
  const d = Math.abs(days);
  if (d >= 730) return plural(Math.floor(d / 365), "year");
  if (d >= 60) return plural(Math.floor(d / 30), "month");
  return plural(d, "day");
}
export function docStatus(row: Pick<DocRow, "expiryKind" | "expiryDate">, today: string): DocStatus {
  if (row.expiryKind !== "date") return { label: "Never expires", tone: "bg-accent/15 text-accent", bar: "var(--accent)", detail: "" };
  if (!row.expiryDate || !today) return { label: "No expiry date", tone: "bg-surface-muted text-gray-600", bar: "#94a3b8", detail: "Add the expiry date to track it" };
  const days = Math.round((Date.parse(row.expiryDate) - Date.parse(today)) / DAY);
  if (days < 0) return { label: "Expired", tone: "bg-red-100 text-red-800", bar: "#dc2626", detail: `Expired ${span(days)} ago` };
  if (days <= EXPIRING_SOON_DAYS) return { label: "Expiring soon", tone: "bg-amber-100 text-amber-900", bar: "#d97706", detail: days === 0 ? "Expires today" : `Expires in ${span(days)}` };
  return { label: "Active", tone: "bg-emerald-100 text-emerald-800", bar: "#059669", detail: `Valid for ${span(days)} more` };
}

const ICONS: [RegExp, LucideIcon][] = [
  [/passport/i, BookUser], [/visa|green\s*card|resident|ead|i-?94/i, Plane], [/driv|licen[cs]e|\bdl\b/i, Car],
  [/aadhaa?r|biometric/i, Fingerprint], [/pan|tax|ssn|social/i, Landmark], [/health|insurance|medical/i, HeartPulse],
  [/birth|marriage|certificate|deed|will/i, Stamp], [/id|card/i, IdCard],
];
const iconFor = (type: string) => ICONS.find(([re]) => re.test(type))?.[1] ?? ShieldCheck;
const fmt = (ymd: string) => new Date(`${ymd}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const masked = (value: string) => (value.length <= 4 ? "•".repeat(value.length) : `${"•".repeat(Math.min(6, value.length - 4))} ${value.slice(-4)}`);

const field = "w-full rounded-xl border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none transition focus:border-accent";

export function DocumentCard({ row, today, dirty, saving, highlight, duplicate, onChange, onSave, onDelete, onAddProofs, onRemoveProof, onOpenProof }: {
  row: DocRow; today: string; dirty: boolean; saving: boolean; highlight: boolean; duplicate: boolean;
  onChange: (patch: Partial<DocRow>) => void; onSave: () => void; onDelete: () => void;
  onAddProofs: (files: File[]) => Promise<void>; onRemoveProof: (proof: Proof) => void; onOpenProof: (index: number) => void;
}) {
  const [revealed, setRevealed] = useState(!row.savedId);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const status = docStatus(row, today);
  const Icon = iconFor(row.identityType);
  const label = row.identityType.trim() || "New document";
  const badDates = row.expiryKind === "date" && row.issueDate && row.expiryDate && row.expiryDate < row.issueDate;
  // Validity timeline: how much of the document's life has passed.
  const life = row.expiryKind === "date" && row.issueDate && row.expiryDate && !badDates && today
    ? Math.min(1, Math.max(0, (Date.parse(today) - Date.parse(row.issueDate)) / (Date.parse(row.expiryDate) - Date.parse(row.issueDate) || 1))) : null;

  async function copy() {
    try { await navigator.clipboard.writeText(row.idNumber); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  }

  return (
    <motion.article layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
      className={`relative flex flex-col gap-4 overflow-hidden rounded-card bg-surface p-5 shadow-[var(--shadow)] ${highlight ? "ring-2 ring-accent" : ""}`}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: status.bar }} aria-hidden />

      {/* Header: type, status, and the small action buttons */}
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent" aria-hidden><Icon size={21} /></span>
        <div className="min-w-0 flex-1">
          <input list="identity-suggestions" value={row.identityType} onChange={(e) => onChange({ identityType: e.target.value })} placeholder="Document type, e.g. Passport"
            aria-label="Document type" aria-invalid={duplicate} maxLength={60}
            className="-ml-1 w-full rounded-lg bg-transparent px-1 py-0.5 text-lg font-bold outline-none transition placeholder:font-medium placeholder:text-gray-400 hover:bg-surface-muted/60 focus:bg-surface-muted/60" />
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.tone}`}>{status.label}</span>
            {status.detail && <span className="text-xs text-gray-500">{status.detail}</span>}
          </div>
          {duplicate && <p className="mt-1 text-xs font-medium text-danger">You already have a document with this name.</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => picker.current?.click()} disabled={uploading} title={`Add a photo or PDF (saved to Files › Photos › ${IDENTITY_FOLDER})`} aria-label={`Add photo or PDF of ${label}`}
            className="grid h-9 w-9 place-items-center rounded-xl text-gray-500 transition hover:bg-surface-muted hover:text-accent disabled:opacity-60">
            {uploading ? <Loader2 size={17} className="animate-spin" /> : <Camera size={17} />}
          </button>
          <button type="button" onClick={onDelete} title="Delete" aria-label={`Delete ${label}`} className="grid h-9 w-9 place-items-center rounded-xl text-gray-500 transition hover:bg-red-50 hover:text-danger"><Trash2 size={17} /></button>
          <button type="button" onClick={onSave} disabled={!dirty || saving || duplicate} aria-label={`Save ${label}`}
            className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition ${dirty ? "bg-accent text-on-accent shadow-sm hover:brightness-105" : "text-gray-400"} disabled:cursor-not-allowed`}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : dirty ? <Save size={15} /> : <Check size={15} />}{saving ? "Saving" : dirty ? "Save" : "Saved"}
          </button>
          <input ref={picker} type="file" multiple accept="image/*,.heic,.heif,application/pdf,.pdf" className="hidden" tabIndex={-1} aria-hidden
            onChange={async (e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (!files.length) return; setUploading(true); await onAddProofs(files); setUploading(false); }} />
        </div>
      </div>

      {/* ID number: masked until you choose to see it (safe when sharing a screen) */}
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">ID number</p>
        {revealed || !row.idNumber ? (
          <div className="flex items-center gap-1.5">
            <input value={row.idNumber} onChange={(e) => onChange({ idNumber: e.target.value })} placeholder="Document number" aria-label={`${label} number`} autoComplete="off" spellCheck={false}
              className={`${field} font-mono tracking-wider`} />
            {row.savedId && row.idNumber && <button type="button" onClick={() => setRevealed(false)} aria-label="Hide number" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-gray-500 hover:bg-surface-muted"><EyeOff size={16} /></button>}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="flex-1 rounded-xl bg-surface-muted/60 px-3 py-2 font-mono text-sm tracking-wider">{masked(row.idNumber)}</span>
            <button type="button" onClick={() => setRevealed(true)} aria-label="Show number" className="grid h-9 w-9 place-items-center rounded-xl text-gray-500 hover:bg-surface-muted"><Eye size={16} /></button>
            <button type="button" onClick={copy} aria-label="Copy number" className="grid h-9 w-9 place-items-center rounded-xl text-gray-500 hover:bg-surface-muted">{copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}</button>
          </div>
        )}
      </div>

      {/* Dates: issued and expires side by side; "No expiry" replaces the date when it doesn't expire */}
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Issued</span>
          <input type="date" value={row.issueDate} onChange={(e) => onChange({ issueDate: e.target.value })} className={`${field} ${row.issueDate ? "" : "text-gray-400"}`} />
        </label>
        <div className="flex flex-col gap-1">
          <span className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Expires
            <button type="button" aria-pressed={row.expiryKind !== "date"} onClick={() => onChange(row.expiryKind === "date" ? { expiryKind: "never", expiryDate: "" } : { expiryKind: "date" })}
              className={`hit rounded-full px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal transition ${row.expiryKind !== "date" ? "bg-accent text-on-accent" : "bg-surface-muted text-gray-600 hover:text-fg"}`}>No expiry</button>
          </span>
          {row.expiryKind === "date"
            ? <input type="date" aria-label={`${label} expiry date`} aria-invalid={Boolean(badDates)} min={row.issueDate || undefined} value={row.expiryDate} onChange={(e) => onChange({ expiryDate: e.target.value })} className={`${field} ${row.expiryDate ? "" : "text-gray-400"}`} />
            : <span className="rounded-xl bg-surface-muted/60 px-3 py-2 text-sm font-medium text-gray-600">Never expires</span>}
        </div>
      </div>
      {badDates && <p className="-mt-2 text-xs font-medium text-danger">The expiry date is before the issue date.</p>}

      {life !== null && (
        <div aria-hidden>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted"><div className="anim-grow h-full rounded-full" style={{ width: `${Math.max(life * 100, 2)}%`, background: status.bar }} /></div>
          <div className="mt-1 flex justify-between text-[11px] text-gray-500"><span>{fmt(row.issueDate)}</span><span>{fmt(row.expiryDate)}</span></div>
        </div>
      )}

      {/* Proofs: photos/PDFs of this document, kept in Files › Photos › Identity & Legal */}
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Proof {row.proofs.length > 0 && <span className="font-medium normal-case tracking-normal">· {row.proofs.length}</span>}</p>
        <div className="flex flex-wrap gap-2">
          {row.proofs.map((proof, i) => (
            <div key={proof.id} className="group relative h-16 w-16 overflow-hidden rounded-xl bg-surface-muted shadow-sm">
              <button type="button" onClick={() => onOpenProof(i)} aria-label={`Open ${proof.fileName}`} className="h-full w-full">
                {proof.category === "PHOTO"
                  ? <SmartImage file={proof} lazy className="h-full w-full object-cover" fallback={<span className="grid h-full place-items-center text-gray-400"><FileText size={20} /></span>} />
                  : <span className="grid h-full place-items-center text-gray-500"><FileText size={22} /><span className="sr-only">PDF</span></span>}
              </button>
              <button type="button" onClick={() => onRemoveProof(proof)} aria-label={`Remove ${proof.fileName} from ${label}`} title="Remove from this document (stays in Files)"
                className="hit absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/55 text-white opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"><X size={12} /></button>
            </div>
          ))}
          <button type="button" onClick={() => picker.current?.click()} disabled={uploading}
            className="flex h-16 min-w-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-surface-muted px-2 text-[11px] font-medium text-gray-500 transition hover:border-accent hover:text-accent">
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}{uploading ? "Adding" : "Add"}
          </button>
        </div>
      </div>

      {dirty && <p className="-mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-800"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />{row.savedId ? "Unsaved changes" : "Not saved yet"}</p>}
    </motion.article>
  );
}
