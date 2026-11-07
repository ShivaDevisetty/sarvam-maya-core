"use client";
import { CloseButton } from "@/components/ui/CloseButton";

import { recordsHref } from "@/lib/moduleFolders";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, Check, CheckCircle2, Copy, Eye, EyeOff, Info, Loader2, Pencil, Save, Trash2, Undo2, X, XCircle } from "@/components/icons/lucide";
import { SmartImage, isImage } from "@/components/files/FilePreview";
import { findingFor, remediation, REVIEW_STATES, stateOf } from "@/lib/identityFindings";
import { IDENTITY_FOLDER } from "@/lib/identityTypes";
import { LookBadge } from "@/components/ui/LookBadge";
import { fmtDate, masked, SEV_VAR, type Doc, type DocFields, type Proof } from "./types";
import s from "./identity.module.css";
import { dateLocale, hour12 } from "@/lib/displayState";

const TABS = ["Overview", "Proofs", "Activity log", "Properties", "Notes"] as const;
type Tab = (typeof TABS)[number];
const fieldsOf = (d: Doc): DocFields => ({ identityType: d.identityType, idNumber: d.idNumber, issueDate: d.issueDate, expiryDate: d.expiryDate, expiryKind: d.expiryKind, notes: d.notes });

// One document as an Azure-style blade: command bar, left menu, Overview with Essentials, the validity "path" and what to
// do about it. Edit turns Essentials into a form; nothing is saved until Save.
export function DocumentBlade({ doc, today, startEditing, nameTaken, onSave, onSetState, onDelete, onAddProofs, onRemoveProof, onOpenProof, onClose }: {
  doc: Doc; today: string; startEditing: boolean;
  nameTaken: (name: string, id: string | null) => boolean;
  onSave: (fields: DocFields) => Promise<string | null>; // error message, or null when saved
  onSetState: (state: string | null) => Promise<void>;
  onDelete: () => void; onAddProofs: (files: File[]) => Promise<void>; onRemoveProof: (proof: Proof) => void; onOpenProof: (index: number) => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [editing, setEditing] = useState(startEditing || !doc.id);
  const [form, setForm] = useState<DocFields>(() => fieldsOf(doc));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activity, setActivity] = useState<{ id: string; action: string; summary: string; createdAt: string }[] | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!editing) setForm(fieldsOf(doc)); }, [doc, editing]);
  const dirty = editing && JSON.stringify(form) !== JSON.stringify(fieldsOf(doc));
  const close = () => { if (dirty && !window.confirm("Discard your changes?")) return; onClose(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (tab !== "Activity log" || !doc.id) return;
    fetch(`/api/identity/${doc.id}/activity`).then((r) => (r.ok ? r.json() : { entries: [] })).then((d) => setActivity(d.entries)).catch(() => setActivity([]));
  }, [tab, doc.id, doc.updatedAt]);

  const f = findingFor(doc, today);
  const state = stateOf(doc.reviewState, f.severity);
  const name = doc.identityType || "New document";
  const badDates = form.expiryKind === "date" && form.issueDate && form.expiryDate && form.expiryDate < form.issueDate;

  async function save() {
    const type = form.identityType.trim();
    if (!type) return setError("Give the document a name, e.g. Passport.");
    if (nameTaken(type, doc.id)) return setError(`You already have a “${type}”.`);
    if (badDates) return setError("The expiry date is before the issue date.");
    if (!form.idNumber.trim() && !form.issueDate && !form.expiryDate && form.expiryKind === "date") return setError("Add a number or a date before saving.");
    setBusy(true); setError("");
    const problem = await onSave({ ...form, identityType: type, idNumber: form.idNumber.trim(), notes: form.notes.trim() });
    setBusy(false);
    if (problem) setError(problem); else setEditing(false);
  }
  // Discard: a new document closes; an existing one goes back to its saved values.
  const discard = () => { if (!doc.id) return close(); setForm(fieldsOf(doc)); setError(""); setEditing(false); };
  async function copy() {
    try { await navigator.clipboard.writeText(doc.idNumber); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  }
  const set = (patch: Partial<DocFields>) => setForm((cur) => ({ ...cur, ...patch }));
  const sevBadge = <span className={s.badge} style={{ background: SEV_VAR[f.severity] }}>{f.severity.toUpperCase()}</span>;
  const bannerStyle = f.severity === "High" ? { background: "var(--bad-bg)" } : f.severity === "Medium" || f.severity === "Low" ? { background: "var(--warn-bg)" } : { background: "var(--ok-bg)" };
  const BannerIcon = f.severity === "High" ? XCircle : f.severity === "Passed" ? CheckCircle2 : f.severity === "Info" ? Info : AlertTriangle;

  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section className={`${s.blade} liquid-glass`} role="dialog" aria-modal="true" aria-labelledby="blade-title">
        <header className={s.titlebar}>
          <span className={s.winTitle}>My IDs</span>
          <CloseButton onClose={close} />
        </header>
        <div className="px-5 pt-3">
          <div className="flex items-start gap-3">
            <LookBadge kind="id-type" lookKey={doc.identityType || "new"} name={doc.identityType || "New document"} size={40} editable={Boolean(doc.identityType)} />
            <div className="min-w-0 flex-1">
              <h2 id="blade-title" className="truncate text-xl font-semibold">{name}</h2>
              <p className={`text-[13px] ${s.muted}`}>{doc.id ? <>{sevBadge} <span className="ml-1">{f.finding}</span></> : "New document"}</p>
            </div>
          </div>
        </div>
        <div className={`${s.cmd} mt-2 px-3`}>
          {editing ? (
            <>
              <button type="button" className={s.cmdBtn} disabled={busy} onClick={() => { setTab("Overview"); save(); }}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save</button>
              <button type="button" className={s.cmdBtn} disabled={busy} onClick={discard}><Undo2 size={16} />{doc.id ? "Discard changes" : "Discard"}</button>
            </>
          ) : (
            <>
              <button type="button" className={s.cmdBtn} onClick={() => { setEditing(true); setTab("Overview"); }}><Pencil size={16} />Edit</button>
              <button type="button" className={s.cmdBtn} disabled={uploading} title={`Saved to Files › Records › ${IDENTITY_FOLDER}`} onClick={() => picker.current?.click()}>{uploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}Add proof</button>
              <button type="button" className={s.cmdBtn} disabled={!doc.idNumber} onClick={() => setRevealed((v) => !v)}>{revealed ? <EyeOff size={16} /> : <Eye size={16} />}{revealed ? "Hide number" : "Show number"}</button>
              <button type="button" className={s.cmdBtn} disabled={!doc.idNumber} onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy number"}</button>
            </>
          )}
          {doc.id && <button type="button" className={`${s.cmdBtn} ${s.danger}`} onClick={onDelete}><Trash2 size={16} />Delete</button>}
          <input ref={picker} type="file" multiple accept="image/*,.heic,.heif,application/pdf,.pdf" className="hidden" tabIndex={-1} aria-hidden
            onChange={async (e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (!files.length) return; setUploading(true); await onAddProofs(files); setUploading(false); }} />
        </div>

        <div className="grid min-h-0 flex-1 md:grid-cols-[180px_minmax(0,1fr)]">
          <nav className={`${s.bladeMenu} max-md:flex max-md:overflow-x-auto max-md:border-b max-md:border-r-0 max-md:py-0`} aria-label="Document sections">
            {(doc.id ? TABS : TABS.slice(0, 1)).map((t, i) => (
              <div key={t} className={`max-md:shrink-0 ${i === 3 ? "md:mt-2 md:border-t md:pt-2" : ""}`} style={i === 3 ? { borderColor: "var(--az-ln)" } : undefined}>
                <button type="button" aria-current={tab === t} className={`${s.menuItem} ${tab === t ? s.menuOn : ""} max-md:whitespace-nowrap`} onClick={() => setTab(t)}>
                  {t}{t === "Proofs" && doc.proofs.length ? ` (${doc.proofs.length})` : ""}
                </button>
              </div>
            ))}
          </nav>

          <div className="min-w-0 overflow-y-auto px-5 py-4">
            {tab === "Overview" && (editing ? (
              <form className="flex max-w-[640px] flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
                <h3 className={s.sectionTitle}>{doc.id ? "Edit essentials" : "New document"}</h3>
                <label className="flex flex-col gap-1">Document<input className={s.input} list="identity-suggestions" value={form.identityType} onChange={(e) => set({ identityType: e.target.value })} placeholder="e.g. Passport" maxLength={60} autoFocus required /></label>
                <label className="flex flex-col gap-1">Number<input className={`${s.input} ${s.mono}`} value={form.idNumber} onChange={(e) => set({ idNumber: e.target.value })} autoComplete="off" spellCheck={false} /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">Issued<input className={s.input} type="date" value={form.issueDate} onChange={(e) => set({ issueDate: e.target.value })} /></label>
                  <label className="flex flex-col gap-1">Expires
                    {form.expiryKind === "date"
                      ? <input className={s.input} type="date" min={form.issueDate || undefined} value={form.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} aria-invalid={Boolean(badDates)} />
                      : <span className={`${s.input} flex items-center ${s.muted}`}>Never expires</span>}
                  </label>
                </div>
                <label className="flex items-center gap-2 self-start"><input type="checkbox" className="h-4 w-4" checked={form.expiryKind !== "date"} onChange={(e) => set(e.target.checked ? { expiryKind: "never", expiryDate: "" } : { expiryKind: "date" })} />Never expires</label>
                <label className="flex flex-col gap-1">Notes<textarea className={s.input} rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} /></label>
                {error && <p role="alert" className="text-[13px]" style={{ color: "var(--sev-high)" }}>{error}</p>}
                <div className="flex gap-2">
                  <button type="submit" className={s.btn} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null}{busy ? "Saving" : "Save"}</button>
                  <button type="button" className={s.btnGhost} onClick={discard}>Cancel</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-5">
                <div className={s.banner} style={bannerStyle}><BannerIcon size={16} style={{ color: SEV_VAR[f.severity], flexShrink: 0, marginTop: 2 }} /><span>{f.finding}{doc.expiryDate && f.severity !== "Info" ? ` (${fmtDate(doc.expiryDate)})` : ""}. State: <b>{state}</b>.</span></div>
                <div>
                  <h3 className={s.sectionTitle}>Essentials</h3>
                  <div className={s.kv}>
                    <div><span>Type</span><span>{doc.identityType}</span></div>
                    <div><span>Severity</span><span>{sevBadge}</span></div>
                    <div><span>Number</span><span className={s.mono}>{revealed ? doc.idNumber || "—" : masked(doc.idNumber)}</span></div>
                    <div><span>State</span><span>
                      <select aria-label="State" className={`${s.input} !h-7`} value={doc.reviewState ?? ""} onChange={(e) => onSetState(e.target.value || null)}>
                        <option value="">Automatic ({stateOf(null, f.severity)})</option>
                        {REVIEW_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select></span></div>
                    <div><span>Issued</span><span>{fmtDate(doc.issueDate)}</span></div>
                    <div><span>Expires</span><span>{doc.expiryKind === "date" ? fmtDate(doc.expiryDate) : "Never"}</span></div>
                    <div><span>Proofs</span><span><button type="button" className={s.link} onClick={() => setTab("Proofs")}>{doc.proofs.length} {doc.proofs.length === 1 ? "file" : "files"}</button></span></div>
                    <div><span>Last updated</span><span>{doc.updatedAt ? new Date(doc.updatedAt).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" }) : "—"}</span></div>
                  </div>
                </div>
                <div>
                  <h3 className={s.sectionTitle}>Validity path</h3>
                  {doc.expiryKind !== "date" ? <p className={s.muted}>Never expires: there is no path to follow.</p> : (
                    <div className={s.path}>
                      <div className={s.node} style={{ borderTopColor: "var(--sev-ok)" }}><small>Issued</small><b>{fmtDate(doc.issueDate)}</b></div>
                      <div className={s.arrow} />
                      <div className={s.node} style={{ borderTopColor: "var(--az-blue)" }}><small>Today</small><b>{fmtDate(today)}</b>{f.used !== null ? `${Math.round(f.used * 100)}% of validity used` : ""}</div>
                      <div className={s.arrow} />
                      <div className={s.node} style={{ borderTopColor: SEV_VAR[f.severity] }}><small>Expires</small><b>{fmtDate(doc.expiryDate)}</b>{f.finding}</div>
                    </div>
                  )}
                </div>
                <div className={s.remedy}><b>Remediation</b><p className="mt-1">{remediation(doc, f)}</p></div>
                <div>
                  <h3 className={s.sectionTitle}>Proofs</h3>
                  <Thumbs doc={doc} uploading={uploading} onAdd={() => picker.current?.click()} onOpen={onOpenProof} onRemove={onRemoveProof} />
                </div>
              </div>
            ))}

            {tab === "Proofs" && (
              <div className="flex flex-col gap-3">
                <p className={s.muted}>Photos and PDFs of this document. They are kept in <Link href={recordsHref(IDENTITY_FOLDER)}>Files › Records › {IDENTITY_FOLDER}</Link>; removing one here only unlinks it.</p>
                <Thumbs doc={doc} uploading={uploading} onAdd={() => picker.current?.click()} onOpen={onOpenProof} onRemove={onRemoveProof} big />
              </div>
            )}

            {tab === "Activity log" && (
              !doc.id ? <p className={s.muted}>Save the document to start its history.</p> : activity === null ? <p className={s.muted}>Loading…</p> : (
                <table className={s.table}>
                  <thead><tr><th>When</th><th>What</th></tr></thead>
                  <tbody>
                    {activity.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{new Date(a.createdAt).toLocaleString(dateLocale(), { hour12: hour12(),  dateStyle: "medium", timeStyle: "short" })}</td><td>{a.summary}</td></tr>)}
                    {!activity.length && <tr><td colSpan={2} className={s.muted}>No changes recorded yet. Changes are recorded from now on.</td></tr>}
                  </tbody>
                </table>
              )
            )}

            {tab === "Properties" && (
              <div className={s.kv}>
                <div><span>Record ID</span><span className={`${s.mono} break-all text-[13px]`}>{doc.id ?? "not saved"}</span></div>
                <div><span>Expiry option</span><span>{doc.expiryKind === "date" ? "Has an expiry date" : "Never expires"}</span></div>
                <div><span>Created</span><span>{doc.createdAt ? new Date(doc.createdAt).toLocaleString(dateLocale(), { hour12: hour12(),  dateStyle: "medium", timeStyle: "short" }) : "—"}</span></div>
                <div><span>Last updated</span><span>{doc.updatedAt ? new Date(doc.updatedAt).toLocaleString(dateLocale(), { hour12: hour12(),  dateStyle: "medium", timeStyle: "short" }) : "—"}</span></div>
                <div><span>Proof folder</span><span><Link href={recordsHref(IDENTITY_FOLDER)}>Files › Records › {IDENTITY_FOLDER}</Link></span></div>
                <div><span>State</span><span>{doc.reviewState ? `${doc.reviewState} (set by you)` : `${state} (automatic)`}</span></div>
              </div>
            )}

            {tab === "Notes" && (
              <div className="flex max-w-[640px] flex-col gap-3">
                <p className="whitespace-pre-wrap">{doc.notes || <span className={s.muted}>No notes yet.</span>}</p>
                <button type="button" className={`${s.btnGhost} self-start`} onClick={() => { setEditing(true); setTab("Overview"); }}><Pencil size={14} />Edit notes</button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Thumbs({ doc, uploading, onAdd, onOpen, onRemove, big = false }: { doc: Doc; uploading: boolean; onAdd: () => void; onOpen: (i: number) => void; onRemove: (p: Proof) => void; big?: boolean }) {
  const size = big ? { width: 120, height: 90 } : undefined;
  return (
    <div className="flex flex-wrap gap-2">
      {doc.proofs.map((p, i) => (
        <div key={p.id} className={`${s.thumb} group`} style={size}>
          <button type="button" className="h-full w-full" onClick={() => onOpen(i)} aria-label={`Open ${p.fileName}`}>
            {isImage(p) ? <SmartImage file={p} lazy thumb className="h-full w-full object-cover" fallback={<span className="grid h-full place-items-center text-xs">IMG</span>} /> : <span className="grid h-full place-items-center text-xs font-semibold">PDF</span>}
          </button>
          <button type="button" onClick={() => onRemove(p)} aria-label={`Unlink ${p.fileName}`} title="Remove from this document (stays in Files)"
            className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><X size={12} /></button>
        </div>
      ))}
      <button type="button" className={s.thumbAdd} style={size} disabled={!doc.id || uploading} onClick={onAdd} aria-label="Add proof" title={doc.id ? "Add a photo or PDF" : "Save the document first"}>{uploading ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}</button>
    </div>
  );
}
