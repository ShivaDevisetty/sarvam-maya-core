"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Droplet,
  FileText,
  FolderOpen,
  NotebookPen,
  Paperclip,
  Scale,
  ScanLine,
  TriangleAlert,
  Utensils,
} from "@/components/icons/lucide";
import { pageEnter } from "@/lib/motion";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { FilterPills } from "@/components/ui/FilterPills";
import { Fab } from "@/components/ui/Fab";
import { CountUp } from "@/components/ui/CountUp";
import { daysBetween, localYmd, addDays } from "@/lib/taskDates";
import {
  currentPhase,
  FITNESS_FOLDER,
  phaseProgress,
  suspectWeighIns,
  weightOn,
  type Phase,
  type WeighIn,
} from "@/lib/fitnessLog";
import { HEALTH_DOC_TYPES } from "@/lib/fitnessSections";
import {
  DietForm,
  NoteForm,
  UploadForm,
  WeightForm,
  type DietFields,
  type ReportKind,
  type WeightFields,
} from "@/components/fitness/LogForms";
import { HealthTrendCard } from "@/components/fitness/HealthTrendCard";
import { dateLocale } from "@/lib/displayState";

// Fitness: Cashew Material 3 health OS. Weight trajectory, DEXA scans, blood reports,
// diet nutrition tracking, and fitness notes with Cashew typography, shadows, and scheme tokens.

type Body = { id: string; date: string; weightKg: number | null; bodyFatPct: number | null };
type Dexa = {
  id: string;
  scanDate: string;
  facility: string | null;
  bodyFatPct: number | null;
  leanMassKg: number | null;
  visceralFatMassKg: number | null;
};
type Doc = {
  id: string;
  docType: string;
  title: string;
  docDate: string | null;
  ownerRef: string | null;
  fileName: string;
  createdAt: string;
};
type Note = { id: string; date: string; text: string };
type TimelineFilter = "all" | "weight" | "scans" | "blood" | "diets" | "notes";

type Dialog =
  | { kind: "weight"; row?: Body }
  | { kind: "upload"; type: ReportKind }
  | { kind: "diet"; phase?: Phase }
  | { kind: "note"; note?: Note }
  | null;
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "");
const nice = (d: string, year = false) =>
  new Date(`${d}T00:00:00Z`)
    .toLocaleDateString(dateLocale(), {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(year ? { year: "numeric" } : {}),
      timeZone: "UTC",
    })
    .replace(/,/g, "");
const kg = (n: number) => `${Number(n.toFixed(1))}`;
const docUrl = (id: string) => `/api/fitness/documents/${id}?inline=1`;
const docLabel = (t: string) => HEALTH_DOC_TYPES.find((o) => o.value === t)?.label ?? "Document";

export default function FitnessPage() {
  const [body, setBody] = useState<Body[]>([]);
  const [dexa, setDexa] = useState<Dexa[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const get = async (url: string) => {
      const r = await fetch(url);
      return r.ok ? r.json() : [];
    };
    const [b, x, d, p, n] = await Promise.all([
      get("/api/fitness/body"),
      get("/api/fitness/dexa"),
      get("/api/fitness/documents"),
      get("/api/fitness/phases"),
      get("/api/fitness/notes"),
    ]);
    setBody(b);
    setDexa(x);
    setDocs(d);
    setPhases(p);
    setNotes(n);
    setLoading(false);
  }, []);

  useEffect(() => {
    setToday(localYmd());
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const weighIns: WeighIn[] = useMemo(
    () => body.filter((b) => b.weightKg != null).map((b) => ({ id: b.id, day: day(b.date), kg: b.weightKg!, fatPct: b.bodyFatPct })),
    [body]
  );
  const suspect = useMemo(() => suspectWeighIns(weighIns), [weighIns]);
  const trusted = weighIns.filter((w) => !suspect.has(w.id)).sort((a, b) => a.day.localeCompare(b.day));
  const latest = trusted[trusted.length - 1] ?? null;
  const current = today ? currentPhase(phases, today) : null;
  const filesOf = (ref: string) => docs.filter((d) => d.ownerRef === ref);

  // Latest DEXA scan record
  const latestDexa = useMemo(() => {
    if (!dexa.length) return null;
    return [...dexa].sort((a, b) => b.scanDate.localeCompare(a.scanDate))[0];
  }, [dexa]);

  // Saving helpers
  const send = async (url: string, method: string, data?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: data instanceof FormData ? undefined : { "Content-Type": "application/json" },
      body: data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { ok: true as const, json } : { ok: false as const, error: (json.error as string) ?? "Couldn't save it." };
  };

  async function saveWeight(f: WeightFields, row?: Body) {
    const payload = { date: f.date, weightKg: Number(f.weightKg), bodyFatPct: f.bodyFatPct.trim() ? Number(f.bodyFatPct) : null };
    const r = await send("/api/fitness/body", row ? "PATCH" : "POST", row ? { id: row.id, ...payload } : payload);
    if (!r.ok) return r.error;
    setDialog(null);
    setToast(row ? "Weigh-in updated." : `${kg(payload.weightKg)} kg logged.`);
    load();
    return null;
  }

  async function withUploadedFile(form: FormData): Promise<FormData | string> {
    const file = form.get("file");
    if (!(file instanceof File)) return "Choose a file";
    const up = await uploadFiles([file], { folder: FITNESS_FOLDER, shelf: "DOCUMENT" });
    if (!up.ok) return up.error;
    form.delete("file");
    form.set("fileId", up.files[0].id);
    return form;
  }

  async function uploadReport(raw: FormData) {
    const form = await withUploadedFile(raw);
    if (typeof form === "string") return form;
    const r = await send("/api/fitness/documents", "POST", form);
    if (!r.ok) return r.error;
    setDialog(null);
    setToast(`${r.json.title} uploaded.`);
    load();
    return null;
  }

  async function saveDiet(f: DietFields, file: File | null, phase?: Phase) {
    const payload = { kcalPerDay: Number(f.kcalPerDay), startDate: f.startDate, endDate: f.endDate || null, notes: f.notes };
    const r = await send("/api/fitness/phases", phase ? "PATCH" : "POST", phase ? { id: phase.id, ...payload } : payload);
    if (!r.ok) return r.error;
    if (file) {
      const form = new FormData();
      form.append("file", file);
      form.append("docType", "diet_plan");
      form.append("title", file.name);
      form.append("docDate", payload.startDate);
      form.append("ownerRef", `diet:${r.json.id}`);
      const withFile = await withUploadedFile(form);
      if (typeof withFile === "string") {
        load();
        return `The diet is saved, but the file wasn't: ${withFile}`;
      }
      const up = await send("/api/fitness/documents", "POST", withFile);
      if (!up.ok) {
        load();
        return `The diet is saved, but the file wasn't: ${up.error}`;
      }
    }
    setDialog(null);
    setToast(phase ? "Diet updated." : `${payload.kcalPerDay.toLocaleString()} kcal/day diet started.`);
    load();
    return null;
  }

  async function endDiet(p: Phase) {
    const yesterday = addDays(today, -1);
    if (p.startDate > yesterday) return remove(`/api/fitness/phases?id=${p.id}`, "this diet (it started today) and its files");
    const r = await send("/api/fitness/phases", "PATCH", { id: p.id, endDate: yesterday });
    if (!r.ok) return setToast(r.error);
    setToast("Diet ended. It stays in the timeline as history.");
    load();
  }

  async function saveNote(f: { date: string; text: string }, note?: Note) {
    const r = await send("/api/fitness/notes", note ? "PATCH" : "POST", note ? { id: note.id, ...f } : f);
    if (!r.ok) return r.error;
    setDialog(null);
    setToast(note ? "Note updated." : "Note added.");
    load();
    return null;
  }

  async function remove(url: string, what: string, trash = false) {
    if (!window.confirm(trash ? `Delete ${what}? Its file moves to Files › Trash, where you can restore it.` : `Delete ${what}? This can't be undone.`)) return;
    const r = await send(url, "DELETE");
    if (!r.ok) return setToast(r.error);
    setDialog(null);
    setToast(trash ? `Deleted ${what}. The file is in Files › Trash.` : `Deleted ${what}.`);
    load();
  }

  // ---- timeline items ----
  type Item = { key: string; day: string; order: number; kind: TimelineFilter; node: React.ReactNode };
  const items: Item[] = useMemo(() => {
    if (!today) return [];
    const list: Item[] = [];
    for (const w of weighIns) {
      const row = body.find((b) => b.id === w.id)!;
      const off = suspect.has(w.id);
      list.push({
        key: `w${w.id}`,
        day: w.day,
        order: 2,
        kind: "weight",
        node: (
          <TimelineRow
            icon={off ? <TriangleAlert size={18} /> : <Scale size={18} />}
            iconTone={off ? "warn" : "accent"}
            title={off ? "Weigh-in looks off" : "Weigh-in"}
            subtitle={
              off
                ? `${nice(w.day)} · far from surrounding weigh-ins. Tap to fix or delete.`
                : `${nice(w.day)}${w.fatPct != null ? ` · body fat ${w.fatPct}%` : ""}`
            }
            onClick={() => setDialog({ kind: "weight", row })}
            badge={<span className="text-base font-bold text-fg">{kg(w.kg)} <small className="text-xs font-normal text-muted">kg</small></span>}
          />
        ),
      });
    }
    for (const x of dexa) {
      const files = filesOf(`dexa:${x.id}`);
      const facts = [
        x.facility,
        x.bodyFatPct != null && `body fat ${x.bodyFatPct}%`,
        x.leanMassKg != null && `lean ${x.leanMassKg} kg`,
        x.visceralFatMassKg != null && `visceral ${x.visceralFatMassKg} kg`,
      ]
        .filter(Boolean)
        .join(" · ");
      list.push({
        key: `x${x.id}`,
        day: day(x.scanDate),
        order: 1,
        kind: "scans",
        node: (
          <TimelineRow
            icon={<ScanLine size={18} />}
            iconTone="accent"
            title="DEXA Body Scan"
            subtitle={`${nice(day(x.scanDate))}${facts ? ` · ${facts}` : ""}`}
            files={files}
            badge={x.bodyFatPct != null ? <span className="rounded-full bg-container px-2.5 py-1 text-xs font-semibold text-on-container">{x.bodyFatPct}% fat</span> : undefined}
          />
        ),
      });
    }
    for (const d of docs.filter((d) => !d.ownerRef || !/^(dexa|diet):/.test(d.ownerRef))) {
      const isBlood = d.docType === "blood_test";
      list.push({
        key: `d${d.id}`,
        day: day(d.docDate) || day(d.createdAt),
        order: 1,
        kind: isBlood ? "blood" : "scans",
        node: (
          <TimelineRow
            icon={isBlood ? <Droplet size={18} /> : d.docType === "dexa_report" ? <ScanLine size={18} /> : <FileText size={18} />}
            iconTone={isBlood ? "expense" : "accent"}
            title={d.title}
            subtitle={`${nice(day(d.docDate) || day(d.createdAt))} · ${docLabel(d.docType)} · ${d.fileName.split(".").pop()?.toUpperCase()}`}
            href={docUrl(d.id)}
            action={
              <button
                type="button"
                onClick={() => remove(`/api/fitness/documents/${d.id}`, `"${d.title}"`, true)}
                className="hit rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:bg-expense/10 hover:text-expense transition-colors"
              >
                Delete
              </button>
            }
          />
        ),
      });
    }
    for (const p of phases) {
      const files = filesOf(`diet:${p.id}`);
      const len = p.endDate ? daysBetween(p.startDate, p.endDate) + 1 : null;
      list.push({
        key: `ps${p.id}`,
        day: p.startDate,
        order: 0,
        kind: "diets",
        node: (
          <TimelineRow
            icon={<Utensils size={18} />}
            iconTone="peach"
            title={`Diet started · ${p.kcalPerDay.toLocaleString()} kcal/day`}
            subtitle={`${nice(p.startDate)} · ${p.endDate ? `until ${nice(p.endDate)}` : "no end date"}${p.notes ? ` · ${p.notes}` : ""}`}
            onClick={() => setDialog({ kind: "diet", phase: p })}
            files={files}
            badge={<span className="rounded-full bg-tint-peach px-2.5 py-1 text-xs font-bold text-fg">Active</span>}
          />
        ),
      });
      if (p.endDate && p.endDate < today) {
        const a = weightOn(weighIns, p.startDate, suspect),
          b = weightOn(weighIns, p.endDate, suspect);
        list.push({
          key: `pe${p.id}`,
          day: p.endDate,
          order: 3,
          kind: "diets",
          node: (
            <TimelineRow
              icon={<Utensils size={18} />}
              iconTone="muted"
              title={`Diet ended · ${p.kcalPerDay.toLocaleString()} kcal/day`}
              subtitle={`${nice(p.endDate)} · ran ${len} days${a && b ? ` · ${kg(a.kg)} → ${kg(b.kg)} kg` : ""}`}
              onClick={() => setDialog({ kind: "diet", phase: p })}
            />
          ),
        });
      }
    }
    for (const n of notes) {
      list.push({
        key: `n${n.id}`,
        day: n.date,
        order: 4,
        kind: "notes",
        node: (
          <TimelineRow
            icon={<NotebookPen size={18} />}
            iconTone="yellow"
            title="Note"
            subtitle={nice(n.date)}
            text={n.text}
            onClick={() => setDialog({ kind: "note", note: n })}
          />
        ),
      });
    }
    return list.sort((a, b) => b.day.localeCompare(a.day) || b.order - a.order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, weighIns, suspect, body, dexa, docs, phases, notes]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((it) => it.kind === filter);
  }, [items, filter]);

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col pb-16">
      <PageHeader
        title="Fitness"
        subtitle="Weight trajectory, body composition, blood labs, nutrition & fitness logs."
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-5 sm:p-8">
        {loading || !today ? (
          <div className="rounded-card bg-surface p-12 text-center shadow-[var(--shadow)]">
            <p className="text-sm font-medium text-muted animate-pulse">Loading fitness data…</p>
          </div>
        ) : (
          <>
            {/* Quick Action Toolbar (Pill Actions Matching Cashew M3 Style) */}
            <div className="flex flex-wrap items-center gap-2.5 rounded-card bg-surface p-3.5 shadow-[var(--shadow)]">
              <ActionButton
                onClick={() => setDialog({ kind: "weight" })}
                icon={<Scale size={16} />}
              >
                Log weight
              </ActionButton>
              <ActionButton
                onClick={() => setDialog({ kind: "upload", type: "dexa_report" })}
                icon={<ScanLine size={16} />}
              >
                Upload DEXA
              </ActionButton>
              <ActionButton
                onClick={() => setDialog({ kind: "upload", type: "blood_test" })}
                icon={<Droplet size={16} />}
              >
                Upload blood report
              </ActionButton>
              <ActionButton
                onClick={() => setDialog({ kind: "diet", phase: current ?? undefined })}
                icon={<Utensils size={16} />}
              >
                Diet
              </ActionButton>
              <ActionButton
                onClick={() => setDialog({ kind: "note" })}
                icon={<NotebookPen size={16} />}
              >
                Add note
              </ActionButton>

              <a
                href={recordsHref(FITNESS_FOLDER)}
                className="hit ml-auto flex items-center gap-1.5 self-center text-xs font-semibold text-muted hover:text-accent transition-colors"
                title="Every health report and diet plan is safely organized in Files › Records › Fitness"
              >
                <FolderOpen size={16} />
                Files › Records › Fitness
              </a>
            </div>

            {/* Active Nutrition & Diet Phase (if ongoing) */}
            {current && (
              <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-tint-peach text-fg">
                      <Utensils size={16} />
                    </span>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted">CURRENT NUTRITION PLAN</span>
                      <p className="text-xl font-extrabold text-fg sm:text-2xl">
                        <CountUp value={current.kcalPerDay} format={(v) => Number(v).toLocaleString()} />{" "}
                        <small className="text-xs font-normal text-muted">kcal / day</small>
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: "diet", phase: current })}
                      className="hit rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => endDiet(current)}
                      className="hit rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-fg hover:bg-container hover:text-on-container transition-colors"
                    >
                      End
                    </button>
                  </div>
                </div>
                {(() => {
                  const pr = phaseProgress(current, today);
                  return (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-xs text-muted">
                        <span>
                          Day {pr.day}
                          {pr.total ? ` of ${pr.total}` : ""}
                        </span>
                        <span>{pr.left != null ? (pr.left === 0 ? "Final day" : `${pr.left} days left`) : "Ongoing"}</span>
                      </div>
                      {pr.pct != null && (
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent transition-all duration-500"
                            style={{ width: `${Math.round(pr.pct * 100)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Health Visual Trend & 7-Day Moving Average Card (Directly above Activity & Records) */}
            <HealthTrendCard
              weighIns={trusted}
              dexaScans={dexa}
              totalLogs={items.length}
              today={today}
            />

            {/* Activity Timeline Section with Cashew Filter Pills */}
            <section className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
                <div>
                  <h2 className="text-lg font-bold text-fg">Activity & Records</h2>
                  <p className="text-xs text-muted">Chronological timeline of all logged weigh-ins, scans and lab tests.</p>
                </div>
                <FilterPills<TimelineFilter>
                  value={filter}
                  onChange={(f) => setFilter(f)}
                  options={[
                    { value: "all", label: "All Activity", icon: <Calendar size={14} /> },
                    { value: "weight", label: "Weigh-Ins", icon: <Scale size={14} /> },
                    { value: "scans", label: "Body Scans", icon: <ScanLine size={14} /> },
                    { value: "blood", label: "Blood Reports", icon: <Droplet size={14} /> },
                    { value: "diets", label: "Diets", icon: <Utensils size={14} /> },
                    { value: "notes", label: "Notes", icon: <NotebookPen size={14} /> },
                  ]}
                />
              </div>

              <div className="divide-y divide-line">
                {filteredItems.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted">
                    No records found for this filter. Start logging above.
                  </div>
                ) : (
                  filteredItems.map((it, i) => {
                    const month = new Date(`${it.day}T00:00:00Z`).toLocaleDateString(dateLocale(), {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    });
                    const prev =
                      i > 0
                        ? new Date(`${filteredItems[i - 1].day}T00:00:00Z`).toLocaleDateString(dateLocale(), {
                            month: "long",
                            year: "numeric",
                            timeZone: "UTC",
                          })
                        : "";
                    return (
                      <div key={it.key}>
                        {month !== prev && (
                          <div className="bg-surface pt-5 pb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                            {month}
                          </div>
                        )}
                        {it.node}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </>
        )}

        {/* Dialogs */}
        {dialog?.kind === "weight" && (
          <WeightForm
            initial={
              dialog.row
                ? {
                    date: day(dialog.row.date),
                    weightKg: String(dialog.row.weightKg ?? ""),
                    bodyFatPct: dialog.row.bodyFatPct != null ? String(dialog.row.bodyFatPct) : "",
                  }
                : { date: today, weightKg: "", bodyFatPct: "" }
            }
            onSubmit={(f) => saveWeight(f, dialog.row)}
            onDelete={dialog.row ? () => remove(`/api/fitness/body?id=${dialog.row!.id}`, "this weigh-in") : undefined}
            onClose={() => setDialog(null)}
          />
        )}

        {dialog?.kind === "upload" && (
          <UploadForm kind={dialog.type} today={today} onSubmit={uploadReport} onClose={() => setDialog(null)} />
        )}

        {dialog?.kind === "diet" && (
          <DietForm
            editing={!!dialog.phase}
            attachments={dialog.phase ? filesOf(`diet:${dialog.phase.id}`) : []}
            initial={
              dialog.phase
                ? {
                    kcalPerDay: String(dialog.phase.kcalPerDay),
                    startDate: dialog.phase.startDate,
                    endDate: dialog.phase.endDate ?? "",
                    notes: dialog.phase.notes ?? "",
                  }
                : { kcalPerDay: "", startDate: today, endDate: "", notes: "" }
            }
            onSubmit={(f, file) => saveDiet(f, file, dialog.phase)}
            onDelete={dialog.phase ? () => remove(`/api/fitness/phases?id=${dialog.phase!.id}`, "this diet", true) : undefined}
            onRemoveFile={async (id) => {
              const r = await send(`/api/fitness/documents/${id}`, "DELETE");
              if (r.ok) load();
              else setToast(r.error);
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {dialog?.kind === "note" && (
          <NoteForm
            initial={dialog.note ? { date: dialog.note.date, text: dialog.note.text } : { date: today, text: "" }}
            onSubmit={(f) => saveNote(f, dialog.note)}
            onDelete={dialog.note ? () => remove(`/api/fitness/notes?id=${dialog.note!.id}`, "this note") : undefined}
            onClose={() => setDialog(null)}
          />
        )}

        {/* Cashew Floating Action Button (FAB) for fast 1-tap logging */}
        <Fab label="Log weight" onClick={() => setDialog({ kind: "weight" })} />

        {/* Liquid Glass Toast */}
        {toast && (
          <div role="status" className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-5 py-2.5 text-sm font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Cashew Tactile Pill Action Button
function ActionButton({
  onClick,
  icon,
  children,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  primary?: boolean;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hit inline-flex items-center gap-2 rounded-full bg-container px-4 py-2 text-[13px] font-medium text-on-container transition-all duration-150 hover:opacity-90 active:scale-95"
    >
      <span className="shrink-0">{icon}</span>
      <span>{children}</span>
    </button>
  );
}

// Cashew Timeline Row
function TimelineRow({
  icon,
  iconTone,
  title,
  subtitle,
  text,
  badge,
  files,
  onClick,
  href,
  action,
}: {
  icon: React.ReactNode;
  iconTone: "accent" | "peach" | "yellow" | "expense" | "muted" | "warn";
  title: string;
  subtitle: string;
  text?: string;
  badge?: React.ReactNode;
  files?: { id: string; title: string }[];
  onClick?: () => void;
  href?: string;
  action?: React.ReactNode;
}) {
  const toneBg = {
    accent: "bg-container text-on-container",
    peach: "bg-tint-peach text-fg",
    yellow: "bg-tint-yellow text-fg",
    expense: "bg-expense/10 text-expense",
    muted: "bg-surface-muted text-muted",
    warn: "bg-tint-yellow text-fg",
  }[iconTone];

  const content = (
    <>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${toneBg}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-semibold text-fg">{title}</b>
        <span className="block text-xs text-muted">{subtitle}</span>
        {text && <span className="mt-1 block whitespace-pre-wrap text-sm text-fg/90">{text}</span>}
      </span>
      {badge && <span className="shrink-0">{badge}</span>}
    </>
  );

  const rowClasses = "flex w-full items-start gap-3.5 rounded-[16px] p-3 text-left transition-colors hover:bg-surface-muted/60";

  return (
    <div className="py-1">
      <div className="flex items-start gap-2">
        {href ? (
          <a href={href} target="_blank" rel="noopener" className={rowClasses}>
            {content}
          </a>
        ) : onClick ? (
          <button type="button" onClick={onClick} className={rowClasses}>
            {content}
          </button>
        ) : (
          <div className={rowClasses}>{content}</div>
        )}
        {action && <div className="self-center pr-2">{action}</div>}
      </div>
      {files && files.length > 0 && (
        <div className="-mt-1 flex flex-wrap gap-1.5 pb-2 pl-14">
          {files.map((f) => (
            <a
              key={f.id}
              href={docUrl(f.id)}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg hover:border-accent hover:text-accent transition-colors"
            >
              <Paperclip size={12} />
              {f.title}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
