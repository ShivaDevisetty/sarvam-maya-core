"use client";

import { useState } from "react";
import { Loader2, Paperclip, Trash2 } from "@/components/icons/lucide";
import { INPUT, Modal } from "@/components/fitness/LogForms";
import { CATEGORIES, JOURNEY_FOLDER, METRICS, STATUSES, categoryOf } from "@/lib/journey";
import { uploadFiles } from "@/lib/uploadClient";
import type { Milestone } from "./JourneyView";

const LABEL = "flex flex-col gap-1 text-xs font-medium text-muted";
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.heic,.doc,.docx,.txt,application/pdf,image/*";

type Fields = { title: string; category: string; subCategory: string; year: string; status: string; institutionOrOrg: string; location: string; description: string; tags: string; metrics: Record<string, string> };
const fieldsOf = (m: Milestone | null): Fields => ({
  title: m?.title ?? "", category: m?.category ?? "EDUCATION", subCategory: m?.subCategory ?? "", year: m?.year ?? String(new Date().getFullYear()),
  status: m?.status ?? "COMPLETED", institutionOrOrg: m?.institutionOrOrg ?? "", location: m?.location ?? "", description: m?.description ?? "",
  tags: (m?.skillsOrTags ?? []).join(", "), metrics: Object.fromEntries(Object.entries(m?.metrics ?? {}).map(([k, v]) => [k, String(v)])),
});

// Add or edit one milestone: its category and kind, the metrics that kind keeps (grams of gold, a home's stages, a
// car's savings, a grade), and an optional certificate, blueprint or photo, uploaded to the owner's own Google Drive.
export function MilestoneForm({ milestone, onSaved, onDeleted, onClose }: { milestone: Milestone | null; onSaved: (text: string) => void; onDeleted: () => void; onClose: () => void }) {
  const [f, setF] = useState(() => fieldsOf(milestone));
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<Fields>) => { setError(""); setF((current) => ({ ...current, ...patch })); };
  const subs = categoryOf(f.category)?.subs ?? [];
  const metricFields = f.subCategory ? METRICS[f.subCategory]?.fields ?? [] : [];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      let fileId: string | null | undefined;
      if (file) {
        const up = await uploadFiles([file], { folder: JOURNEY_FOLDER, shelf: "DOCUMENT" });
        if (!up.ok) { setError(up.error); return; }
        fileId = up.files[0].id;
      } else if (removeFile) fileId = null;
      const body = {
        title: f.title, category: f.category, subCategory: f.subCategory || null, year: f.year, status: f.status,
        institutionOrOrg: f.institutionOrOrg, location: f.location, description: f.description, skillsOrTags: f.tags,
        metrics: Object.fromEntries(metricFields.map((m) => [m.key, f.metrics[m.key] ?? ""])),
        ...(fileId !== undefined ? { fileId } : {}),
      };
      const res = await fetch(milestone ? `/api/profile/journey/${milestone.id}` : "/api/profile/journey", {
        method: milestone ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Couldn't save. Try again."); return; }
      onSaved(milestone ? `${f.title} updated.` : `${f.title} added to your journey.`);
    } catch {
      setError("Couldn't save. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!milestone || !window.confirm(`Delete ${milestone.title}?${milestone.driveFileId ? " Its file moves to the Trash." : ""}`)) return;
    setBusy(true);
    const res = await fetch(`/api/profile/journey/${milestone.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError("Couldn't delete. Try again."); return; }
    onDeleted();
  }

  return (
    <Modal title={milestone ? "Edit milestone" : "Add a milestone or asset goal"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={save}>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Category
            <select className={INPUT} value={f.category} onChange={(e) => set({ category: e.target.value, subCategory: "", metrics: {} })}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label className={LABEL}>Kind
            <select className={INPUT} value={f.subCategory} onChange={(e) => set({ subCategory: e.target.value, metrics: {} })}>
              <option value="">Any</option>
              {subs.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <label className={LABEL}>Title<input className={INPUT} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="B.Tech in Computer Science" required maxLength={120} autoFocus /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Year or years<input className={INPUT} value={f.year} onChange={(e) => set({ year: e.target.value })} placeholder="2016-2020 or 2030+" required /></label>
          <label className={LABEL}>Status
            <select className={INPUT} value={f.status} onChange={(e) => set({ status: e.target.value })}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>School, employer or brand<input className={INPUT} value={f.institutionOrOrg} onChange={(e) => set({ institutionOrOrg: e.target.value })} maxLength={120} /></label>
          <label className={LABEL}>Place<input className={INPUT} value={f.location} onChange={(e) => set({ location: e.target.value })} maxLength={120} /></label>
        </div>
        {metricFields.length > 0 && (
          <fieldset className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-muted p-3">
            <legend className="px-1 text-xs font-semibold text-fg">Progress and details</legend>
            {metricFields.map((m) => (
              <label key={m.key} className={LABEL}>{m.label}{m.unit ? ` (${m.unit})` : ""}
                <input className={INPUT} inputMode={m.kind === "number" ? "decimal" : "text"} value={f.metrics[m.key] ?? ""} onChange={(e) => set({ metrics: { ...f.metrics, [m.key]: e.target.value } })} />
              </label>
            ))}
          </fieldset>
        )}
        <label className={LABEL}>The story<textarea className={`${INPUT} min-h-24`} value={f.description} onChange={(e) => set({ description: e.target.value })} maxLength={5000} placeholder="What it was, what you learned, what it led to" /></label>
        <label className={LABEL}>Skills or tags, separated by commas<input className={INPUT} value={f.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="TypeScript, Architecture, Equestrian" /></label>
        <div className="flex flex-col gap-1 text-xs text-muted">
          {milestone?.driveFileName && !file && (
            <label className="flex items-center gap-2"><input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} />Remove {milestone.driveFileName} (it moves to the Trash)</label>
          )}
          <label className="flex cursor-pointer items-center gap-2 font-medium text-fg">
            <Paperclip size={15} />{file ? file.name : milestone?.driveFileName ? "Replace the attached file" : "Attach a certificate, blueprint or photo"}
            <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRemoveFile(false); }} />
          </label>
          <span>Saved to your own Google Drive, in Files › Records › Journey. Up to 25 MB.</span>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />}Save</button>
          <button type="button" onClick={onClose} className="rounded-full bg-surface-muted px-4 py-2 text-sm font-semibold hover:bg-surface-strong">Cancel</button>
          {milestone && <button type="button" onClick={remove} disabled={busy} className="ml-auto flex items-center gap-2 rounded-card px-3 py-2 text-sm text-danger hover:bg-danger/10"><Trash2 size={15} />Delete</button>}
        </div>
      </form>
    </Modal>
  );
}
