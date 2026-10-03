"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Paperclip, Trash2, X } from "lucide-react";

// The small forms behind Fitness' buttons: log a weigh-in, upload a DEXA or blood report, start or edit a diet,
// write a note. Each returns an error message (or null) from onSubmit; Escape or a click outside closes.

export const INPUT = "w-full rounded-xl border border-surface-muted bg-surface-muted px-3 py-2 text-sm outline-none focus:border-accent";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-gray-500";
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.heic,application/pdf,image/*";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="hit grid h-8 w-8 place-items-center rounded-full text-gray-500 hover:bg-surface-muted"><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Buttons({ busy, label, onCancel, onDelete }: { busy: boolean; label: string; onCancel: () => void; onDelete?: () => void }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />}{label}</button>
      <button type="button" onClick={onCancel} className="rounded-card border border-surface-muted px-4 py-2 text-sm hover:bg-surface-muted">Cancel</button>
      {onDelete && <button type="button" onClick={onDelete} className="ml-auto flex items-center gap-2 rounded-card px-3 py-2 text-sm text-red-700 hover:bg-red-500/10 dark:text-red-400"><Trash2 size={15} />Delete</button>}
    </div>
  );
}

// Runs a submit handler with a busy flag and shows its error message.
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (e: React.FormEvent, fn: () => Promise<string | null>) => { e.preventDefault(); setBusy(true); setError(""); const problem = await fn(); setBusy(false); if (problem) setError(problem); };
  return { busy, error, setError, run };
}
const Err = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm text-red-700 dark:text-red-400">{text}</p> : null);

export type WeightFields = { date: string; weightKg: string; bodyFatPct: string };
export function WeightForm({ initial, onSubmit, onDelete, onClose }: { initial: WeightFields; onSubmit: (f: WeightFields) => Promise<string | null>; onDelete?: () => void; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const { busy, error, setError, run } = useSubmit();
  return (
    <Modal title={onDelete ? "Edit weigh-in" : "Log weight"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => { const kg = Number(f.weightKg); if (!(kg > 0 && kg < 400)) { setError("Enter your weight in kg, e.g. 80.6"); return null; } return onSubmit(f); })}>
        <label className={LABEL}>Date<input className={INPUT} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Weight (kg)<input className={INPUT} inputMode="decimal" value={f.weightKg} onChange={(e) => setF({ ...f, weightKg: e.target.value })} placeholder="80.6" autoFocus /></label>
          <label className={LABEL}>Body fat % (optional)<input className={INPUT} inputMode="decimal" value={f.bodyFatPct} onChange={(e) => setF({ ...f, bodyFatPct: e.target.value })} placeholder="19.8" /></label>
        </div>
        <Err text={error} />
        <Buttons busy={busy} label="Save" onCancel={onClose} onDelete={onDelete} />
      </form>
    </Modal>
  );
}

function FilePick({ file, onFile, label }: { file: File | null; onFile: (f: File | null) => void; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" aria-label={label} onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      <button type="button" onClick={() => input.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-surface-muted px-3 py-4 text-sm text-gray-500 hover:border-accent hover:text-accent">
        <Paperclip size={16} />{file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : label}
      </button>
    </div>
  );
}

export type ReportKind = "dexa_report" | "blood_test";
export function UploadForm({ kind, today, onSubmit, onClose }: { kind: ReportKind; today: string; onSubmit: (form: FormData) => Promise<string | null>; onClose: () => void }) {
  const [title, setTitle] = useState(kind === "dexa_report" ? "DEXA report" : "Blood report");
  const [date, setDate] = useState(today);
  const [file, setFile] = useState<File | null>(null);
  const { busy, error, setError, run } = useSubmit();
  return (
    <Modal title={kind === "dexa_report" ? "Upload a DEXA report" : "Upload a blood report"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => {
        if (!file) { setError("Choose the PDF or photo first."); return null; }
        const form = new FormData();
        form.append("file", file); form.append("docType", kind); form.append("title", title.trim() || file.name); form.append("docDate", date);
        return onSubmit(form);
      })}>
        <FilePick file={file} onFile={setFile} label="Choose the PDF or photo" />
        <label className={LABEL}>Title<input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></label>
        <label className={LABEL}>Date of the report<input className={INPUT} type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <Err text={error} />
        <Buttons busy={busy} label="Upload" onCancel={onClose} />
      </form>
    </Modal>
  );
}

export type DietFields = { kcalPerDay: string; startDate: string; endDate: string; notes: string };
export function DietForm({ initial, editing, attachments, onSubmit, onDelete, onRemoveFile, onClose }: {
  initial: DietFields; editing: boolean; attachments: { id: string; title: string }[];
  onSubmit: (f: DietFields, file: File | null) => Promise<string | null>; onDelete?: () => void; onRemoveFile: (id: string) => void; onClose: () => void;
}) {
  const [f, setF] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const { busy, error, run } = useSubmit();
  return (
    <Modal title={editing ? "Edit diet" : "Start a diet"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, () => onSubmit(f, file))}>
        <label className={LABEL}>Calories per day<input className={INPUT} inputMode="numeric" value={f.kcalPerDay} onChange={(e) => setF({ ...f, kcalPerDay: e.target.value.replace(/[^\d]/g, "") })} placeholder="2000" autoFocus /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>From<input className={INPUT} type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} required /></label>
          <label className={LABEL}>To (optional)<input className={INPUT} type="date" min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></label>
        </div>
        <label className={LABEL}>Notes<textarea className={INPUT} rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={1000} placeholder="High protein, no sugar on weekdays…" /></label>
        {attachments.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {attachments.map((a) => <li key={a.id} className="flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-1.5"><Paperclip size={14} className="text-gray-500" /><span className="flex-1 truncate">{a.title}</span><button type="button" onClick={() => onRemoveFile(a.id)} aria-label={`Remove ${a.title}`} className="hit text-gray-500 hover:text-red-600"><X size={14} /></button></li>)}
          </ul>
        )}
        <FilePick file={file} onFile={setFile} label={attachments.length ? "Attach another file" : "Attach the diet plan (PDF or photo)"} />
        {!editing && <p className="text-xs text-gray-500">A diet that is still running ends the day before this one starts.</p>}
        <Err text={error} />
        <Buttons busy={busy} label={editing ? "Save" : "Start diet"} onCancel={onClose} onDelete={onDelete} />
      </form>
    </Modal>
  );
}

export function NoteForm({ initial, onSubmit, onDelete, onClose }: { initial: { date: string; text: string }; onSubmit: (f: { date: string; text: string }) => Promise<string | null>; onDelete?: () => void; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const { busy, error, setError, run } = useSubmit();
  return (
    <Modal title={onDelete ? "Edit note" : "Add a note"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => { if (!f.text.trim()) { setError("Write something first."); return null; } return onSubmit(f); })}>
        <label className={LABEL}>Date<input className={INPUT} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></label>
        <label className={LABEL}>Note<textarea className={INPUT} rows={4} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} maxLength={2000} placeholder="How training went, what the doctor said…" autoFocus /></label>
        <Err text={error} />
        <Buttons busy={busy} label="Save" onCancel={onClose} onDelete={onDelete} />
      </form>
    </Modal>
  );
}
