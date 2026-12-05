"use client";

import { useRef, useState } from "react";
import { Loader2, Paperclip, Trash2, X } from "@/components/icons/lucide";
import { BIOMARKER_RANGES, getBiomarkerBadgeTokens } from "./BiomarkerRanges";
import { Sheet, SheetCloseButton, useSheetClose } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";

// The small forms behind Fitness' buttons: log a weigh-in, upload a DEXA or blood report, start or edit a diet,
// write a note. Each returns an error message (or null) from onSubmit; Escape or a click outside closes.

export const INPUT = "w-full rounded-xl border border-surface-muted bg-surface-muted px-3 py-2 text-sm outline-none focus:border-accent";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-muted";
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.heic,application/pdf,image/*";

// A bottom sheet on phones (drag down to close), a centred card on wider screens (components/ui/Sheet.tsx).
export function Modal({ title, onClose, children, dirty = false }: { title: string; onClose: () => void; children: React.ReactNode; dirty?: boolean }) {
  return (
    <Sheet label={title} onClose={onClose} dirty={dirty}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <SheetCloseButton className="hit grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-muted" />
      </div>
      {children}
    </Sheet>
  );
}

function Buttons({ busy, label, onCancel, onDelete }: { busy: boolean; label: string; onCancel: () => void; onDelete?: () => void }) {
  const close = useSheetClose() ?? onCancel; // inside a sheet, Cancel closes it with its exit
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />}{label}</button>
      <button type="button" onClick={close} className="rounded-full bg-surface-muted px-4 py-2 text-sm font-semibold hover:bg-surface-strong">Cancel</button>
      {onDelete && <button type="button" onClick={onDelete} className="ms-auto flex items-center gap-2 rounded-card px-3 py-2 text-sm text-expense hover:bg-expense/10"><Trash2 size={15} />Delete</button>}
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
const Err = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm text-expense">{text}</p> : null);

export type WeightFields = { date: string; weightKg: string; bodyFatPct: string; restingHeartRate: string };
export function WeightForm({ initial, onSubmit, onDelete, onClose }: { initial: WeightFields; onSubmit: (f: WeightFields) => Promise<string | null>; onDelete?: () => void; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const { busy, error, setError, run } = useSubmit();
  return (
    <Modal title={onDelete ? "Edit weigh-in" : "Log weight"} onClose={onClose} dirty={!busy && JSON.stringify(f) !== JSON.stringify(initial)}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => { const kg = Number(f.weightKg); if (!(kg > 0 && kg < 400)) { setError("Enter your weight in kg, e.g. 80.6"); return null; } return onSubmit(f); })}>
        <label className={LABEL}>Date<input className={INPUT} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Weight (kg)<input className={INPUT} inputMode="decimal" value={f.weightKg} onChange={(e) => setF({ ...f, weightKg: e.target.value })} placeholder="80.6" autoFocus /></label>
          <label className={LABEL}>Body fat % (optional)<input className={INPUT} inputMode="decimal" value={f.bodyFatPct} onChange={(e) => setF({ ...f, bodyFatPct: e.target.value })} placeholder="19.8" /></label>
        </div>
        <label className={LABEL}>Resting heart rate, bpm (optional)<input className={INPUT} inputMode="numeric" value={f.restingHeartRate} onChange={(e) => setF({ ...f, restingHeartRate: e.target.value })} placeholder="62" /></label>
        <Err text={error} />
        <Buttons busy={busy} label="Save" onCancel={onClose} onDelete={onDelete} />
      </form>
    </Modal>
  );
}

// The corridor drawn on the trajectory chart.
export function TargetForm({ label, unit, initial, onSubmit, onDelete, onClose }: { label: string; unit: string; initial?: { low: number; high: number }; onSubmit: (band: { low: number; high: number }) => Promise<string | null>; onDelete?: () => void; onClose: () => void }) {
  const [low, setLow] = useState(initial ? String(initial.low) : "");
  const [high, setHigh] = useState(initial ? String(initial.high) : "");
  const { busy, error, setError, run } = useSubmit();
  return (
    <Modal title={`${label} target band`} onClose={onClose} dirty={!busy && (low !== (initial ? String(initial.low) : "") || high !== (initial ? String(initial.high) : ""))}>
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => { const a = Number(low), b = Number(high); if (!(a > 0 && b > a)) { setError("Enter a range, with the lower number first."); return null; } return onSubmit({ low: a, high: b }); })}>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>From ({unit})<input className={INPUT} inputMode="decimal" value={low} onChange={(e) => setLow(e.target.value)} autoFocus /></label>
          <label className={LABEL}>To ({unit})<input className={INPUT} inputMode="decimal" value={high} onChange={(e) => setHigh(e.target.value)} /></label>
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
      <button type="button" onClick={() => input.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-surface-muted px-3 py-4 text-sm text-muted hover:border-accent hover:text-accent">
        <Paperclip size={16} />{file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : label}
      </button>
    </div>
  );
}

export type ReportKind = "dexa_report" | "blood_test";
const REPORT_TITLE: Record<ReportKind, string> = { dexa_report: "DEXA report", blood_test: "Blood report" };
// choose: the header's Upload report, which picks the kind in the form; the tabs open it on one kind.
export function UploadForm({ kind: initialKind, choose = false, today, onSubmit, onClose }: { kind: ReportKind; choose?: boolean; today: string; onSubmit: (form: FormData) => Promise<string | null>; onClose: () => void }) {
  const [kind, setKind] = useState(initialKind);
  const [title, setTitle] = useState(REPORT_TITLE[initialKind]);
  const [date, setDate] = useState(today);
  const [file, setFile] = useState<File | null>(null);
  const [showBiomarkers, setShowBiomarkers] = useState(false);
  const [biomarkers, setBiomarkers] = useState<Record<string, string>>({
    vitamin_d: "",
    hba1c: "",
    fasting_glucose: "",
    total_cholesterol: "",
    ldl_cholesterol: "",
    hdl_cholesterol: "",
    triglycerides: "",
    testosterone: "",
  });
  const { busy, error, setError, run } = useSubmit();

  const isBlood = kind === "blood_test";

  return (
    <Modal title={choose ? "Upload a report" : kind === "dexa_report" ? "Upload a DEXA report" : "Upload a blood report"} onClose={onClose}>
      {choose && (
        <Segmented<ReportKind> label="Kind of report" value={kind}
          onChange={(next) => { if (title === REPORT_TITLE[kind]) setTitle(REPORT_TITLE[next]); setKind(next); }}
          options={[{ value: "dexa_report", label: "DEXA scan", className: "flex-1" }, { value: "blood_test", label: "Blood test", className: "flex-1" }]} />
      )}
      <form className="flex flex-col gap-3" onSubmit={(e) => run(e, async () => {
        if (!file) { setError("Choose the PDF or photo first."); return null; }
        const form = new FormData();
        form.append("file", file);
        form.append("docType", kind);

        // Serialize biomarker tags if entered
        const parsedBiomarkers: Record<string, number> = {};
        for (const [k, v] of Object.entries(biomarkers)) {
          const num = Number(v.trim());
          if (v.trim() && !Number.isNaN(num)) parsedBiomarkers[k] = num;
        }

        let finalTitle = title.trim() || file.name;
        if (isBlood && Object.keys(parsedBiomarkers).length > 0) {
          form.append("ownerRef", `biomarkers:${JSON.stringify(parsedBiomarkers)}`);
        }

        form.append("title", finalTitle);
        form.append("docDate", date);
        return onSubmit(form);
      })}>
        <FilePick file={file} onFile={setFile} label="Choose the PDF or photo" />
        <label className={LABEL}>Title<input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></label>
        <label className={LABEL}>Date of the report<input className={INPUT} type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>

        {isBlood && (
          <div className="mt-1 rounded-2xl bg-surface-muted p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-fg">Clinical Biomarkers (Optional)</p>
                <p className="text-[11px] text-muted">Log key blood test values for instant range analysis</p>
              </div>
              <button
                type="button"
                onClick={() => setShowBiomarkers((s) => !s)}
                className="hit rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
              >
                {showBiomarkers ? "Hide" : "Add Values"}
              </button>
            </div>

            {showBiomarkers && (
              <div className="mt-3 space-y-2.5 max-h-56 overflow-y-auto pe-1">
                {Object.values(BIOMARKER_RANGES).map((bm) => {
                  const val = biomarkers[bm.id] ?? "";
                  const num = Number(val);
                  const evalResult = val && !Number.isNaN(num) ? bm.evaluate(num) : null;
                  const tokens = evalResult ? getBiomarkerBadgeTokens(evalResult.status) : null;

                  return (
                    <div key={bm.id} className="flex flex-col gap-1 rounded-xl bg-surface p-2.5 border border-line/60">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-fg">{bm.name}</span>
                        <span className="text-[10px] text-muted">{bm.referenceRangeText}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            step="any"
                            placeholder="Reading"
                            value={val}
                            onChange={(e) => setBiomarkers({ ...biomarkers, [bm.id]: e.target.value })}
                            className="w-full rounded-lg border border-line bg-surface px-2.5 py-1 text-xs outline-none focus:border-accent"
                          />
                          <span className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted pointer-events-none">
                            {bm.unit}
                          </span>
                        </div>
                        {evalResult && tokens && (
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${tokens.badgeClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${tokens.dotClass}`} />
                            {evalResult.badgeLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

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
            {attachments.map((a) => <li key={a.id} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5"><Paperclip size={14} className="text-muted" /><span className="flex-1 truncate">{a.title}</span><button type="button" onClick={() => onRemoveFile(a.id)} aria-label={`Remove ${a.title}`} className="hit text-muted hover:text-expense"><X size={14} /></button></li>)}
          </ul>
        )}
        <FilePick file={file} onFile={setFile} label={attachments.length ? "Attach another file" : "Attach the diet plan (PDF or photo)"} />
        {!editing && <p className="text-xs text-muted">A diet that is still running ends the day before this one starts.</p>}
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
