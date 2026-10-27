"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Droplet,
  Dumbbell,
  FileText,
  FolderOpen,
  NotebookPen,
  Paperclip,
  Play,
  Plus,
  Salad,
  Scale,
  ScanLine,
  TriangleAlert,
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
import { dateLocale } from "@/lib/displayState";
import { WorkoutLoggerModal } from "@/components/fitness/WorkoutLoggerModal";
import { WorkoutsHistoryTab, type WorkoutRecord } from "@/components/fitness/WorkoutsHistoryTab";
import { RoutinesTab } from "@/components/fitness/RoutinesTab";
import { ExercisesTab } from "@/components/fitness/ExercisesTab";
import type { RoutineDef } from "@/components/fitness/openGymData";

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
type Range = "1M" | "3M" | "1Y" | "All";
type TimelineFilter = "all" | "weight" | "scans" | "blood" | "diets" | "notes";

type Dialog =
  | { kind: "weight"; row?: Body }
  | { kind: "upload"; type: ReportKind }
  | { kind: "diet"; phase?: Phase }
  | { kind: "note"; note?: Note }
  | null;

const RANGE_DAYS: Record<Range, number | null> = { "1M": 30, "3M": 91, "1Y": 365, All: null };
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

type FitnessMainTab = "overview" | "workouts" | "routines" | "exercises";

export default function FitnessPage() {
  const [mainTab, setMainTab] = useState<FitnessMainTab>("overview");
  const [body, setBody] = useState<Body[]>([]);
  const [dexa, setDexa] = useState<Dexa[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [openGymLogger, setOpenGymLogger] = useState<{ active: boolean; routine?: RoutineDef | null }>({ active: false });
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [range, setRange] = useState<Range>("3M");
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const get = async (url: string) => {
      const r = await fetch(url);
      return r.ok ? r.json() : [];
    };
    const [b, x, d, p, n, w] = await Promise.all([
      get("/api/fitness/body"),
      get("/api/fitness/dexa"),
      get("/api/fitness/documents"),
      get("/api/fitness/phases"),
      get("/api/fitness/notes"),
      get("/api/fitness/workouts"),
    ]);
    setBody(b);
    setDexa(x);
    setDocs(d);
    setPhases(p);
    setNotes(n);
    setWorkouts(w);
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

  async function saveWorkout(payload: { type: string; durationMin: number; intensity: string; notes: string }) {
    const res = await send("/api/fitness/workouts", "POST", { ...payload, date: localYmd() });
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setToast("Workout logged to OpenGym history!");
    load();
  }

  async function deleteWorkout(id: string) {
    if (!window.confirm("Delete this workout record? This cannot be undone.")) return;
    const res = await send(`/api/fitness/workouts?id=${id}`, "DELETE");
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setToast("Workout deleted.");
    load();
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
            icon={<Salad size={18} />}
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
              icon={<Salad size={18} />}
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

  // ---- Graph Calculations ----
  const rangeDays = RANGE_DAYS[range];
  const from = !today ? "" : rangeDays ? addDays(today, -rangeDays) : trusted[0]?.day ?? today;
  const shown = trusted.filter((w) => w.day >= from && w.day <= today);
  const first = shown[0];
  const sinceDiet = current && latest ? weightOn(weighIns, current.startDate, suspect) : null;
  const delta = latest && (sinceDiet ? latest.kg - sinceDiet.kg : first ? latest.kg - first.kg : null);
  const latestFat = [...weighIns].filter((w) => w.fatPct != null && !suspect.has(w.id)).sort((a, b) => b.day.localeCompare(a.day))[0]?.fatPct ?? null;

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col pb-16">
      <PageHeader
        title="Fitness"
        subtitle="Weight trajectory, body composition, blood labs, nutrition & fitness logs."
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-5 sm:p-8">
        {/* OpenGym Cashew Segmented Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented<FitnessMainTab>
            label="Fitness module tabs"
            value={mainTab}
            onChange={(tab) => setMainTab(tab)}
            options={[
              { value: "overview", label: "Overview & Health" },
              { value: "workouts", label: `Workouts (${workouts.length})` },
              { value: "routines", label: "Routines" },
              { value: "exercises", label: "Exercises & 1RM" },
            ]}
          />

          <button
            type="button"
            onClick={() => setOpenGymLogger({ active: true })}
            className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-bold text-on-accent hover:opacity-90 shadow-sm transition-all"
          >
            <Dumbbell size={15} />
            <span>Start Workout (OpenGym)</span>
          </button>
        </div>

        {mainTab === "workouts" && (
          <WorkoutsHistoryTab
            workouts={workouts}
            onStartWorkout={() => setOpenGymLogger({ active: true })}
            onDeleteWorkout={deleteWorkout}
          />
        )}

        {mainTab === "routines" && (
          <RoutinesTab
            onStartRoutine={(r) => setOpenGymLogger({ active: true, routine: r })}
          />
        )}

        {mainTab === "exercises" && (
          <ExercisesTab />
        )}

        {mainTab === "overview" && (
          loading || !today ? (
              <div className="rounded-card bg-surface p-12 text-center shadow-[var(--shadow)]">
                <p className="text-sm font-medium text-muted animate-pulse">Loading fitness data…</p>
              </div>
            ) : (
          <>
            {/* Top Stat Cards Grid (Cashew Cards with soft shadow and Metropolis typography) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Card 1: Current Weight & Change */}
              <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted">CURRENT WEIGHT</span>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-container text-on-container">
                    <Scale size={16} />
                  </span>
                </div>
                <div className="my-3">
                  <p className="text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">
                    {latest ? <CountUp value={latest.kg} format={(v) => Number(v).toFixed(1)} /> : "—"}{" "}
                    <small className="text-lg font-medium text-muted">kg</small>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {delta != null ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        delta <= 0 ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                      }`}
                    >
                      {delta <= 0 ? "▼" : "▲"} {kg(Math.abs(delta))} kg
                    </span>
                  ) : null}
                  <span className="text-xs text-muted">
                    {sinceDiet ? "since current diet started" : `over the last ${range === "All" ? "all time" : range}`}
                  </span>
                </div>
              </div>

              {/* Card 2: Body Composition */}
              <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted">BODY COMPOSITION</span>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-muted text-fg">
                    <ScanLine size={16} />
                  </span>
                </div>
                <div className="my-3">
                  <p className="text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">
                    {latestFat != null ? <CountUp value={latestFat} format={(v) => Number(v).toFixed(1)} /> : "—"}{" "}
                    <small className="text-lg font-medium text-muted">% fat</small>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {latestDexa ? (
                    <>
                      {latestDexa.leanMassKg != null && (
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-fg">
                          Lean {latestDexa.leanMassKg} kg
                        </span>
                      )}
                      {latestDexa.visceralFatMassKg != null && (
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-fg">
                          Visceral {latestDexa.visceralFatMassKg} kg
                        </span>
                      )}
                      <span>DEXA {nice(day(latestDexa.scanDate))}</span>
                    </>
                  ) : (
                    <span>Add a DEXA scan or body fat reading</span>
                  )}
                </div>
              </div>

              {/* Card 3: Active Nutrition */}
              <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] flex flex-col justify-between sm:col-span-2 lg:col-span-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted">NUTRITION & DIET</span>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-tint-peach text-fg">
                    <Salad size={16} />
                  </span>
                </div>
                {current ? (
                  <>
                    <div className="my-2">
                      <p className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">
                        <CountUp value={current.kcalPerDay} format={(v) => Number(v).toLocaleString()} />{" "}
                        <small className="text-base font-normal text-muted">kcal / day</small>
                      </p>
                    </div>
                    {(() => {
                      const pr = phaseProgress(current, today);
                      return (
                        <div className="space-y-2">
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
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-muted">
                              {current.startDate} → {current.endDate || "ongoing"}
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDialog({ kind: "diet", phase: current })}
                                className="hit rounded-full bg-container px-2.5 py-1 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => endDiet(current)}
                                className="hit rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-fg hover:bg-container hover:text-on-container transition-colors"
                              >
                                End
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="my-auto py-2">
                    <p className="text-base font-semibold text-fg">No active diet running</p>
                    <p className="mt-1 text-xs text-muted">Set target calories and visualize diet phases on your weight chart.</p>
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: "diet" })}
                      className="hit mt-3 inline-flex items-center gap-1.5 rounded-full bg-container px-3.5 py-1.5 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
                    >
                      <Salad size={14} /> Start a diet
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Weight Chart Section (Cashew Elevated Card with Segmented Range Control) */}
            <section className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-bold text-fg">Weight Trajectory</h2>
                  <p className="text-xs text-muted">
                    {from ? `${nice(from)} to ${nice(today)}` : "Weight trend over time"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Segmented<Range>
                    label="Chart time range"
                    value={range}
                    onChange={(r) => setRange(r)}
                    options={[
                      { value: "1M", label: "1M" },
                      { value: "3M", label: "3M" },
                      { value: "1Y", label: "1Y" },
                      { value: "All", label: "All" },
                    ]}
                  />
                </div>
              </div>

              {/* Cashew Interactive SVG Weight Graph */}
              <CashewWeightGraph points={shown} from={from} to={today} phases={phases} />
            </section>

            {/* Quick Action Toolbar (Pill Actions Matching Cashew M3 Style) */}
            <div className="flex flex-wrap items-center gap-2.5 rounded-card bg-surface p-3.5 shadow-[var(--shadow)]">
              <ActionButton
                onClick={() => setOpenGymLogger({ active: true })}
                icon={<Dumbbell size={16} />}
                highlight
              >
                Start Workout
              </ActionButton>
              <ActionButton
                onClick={() => setDialog({ kind: "weight" })}
                icon={<Scale size={16} />}
                primary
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
                icon={<Salad size={16} />}
                highlight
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
                    { value: "diets", label: "Diets", icon: <Salad size={14} /> },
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
        )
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

        {/* OpenGym Active Workout Logger Modal */}
        {openGymLogger.active && (
          <WorkoutLoggerModal
            initialRoutine={openGymLogger.routine}
            onClose={() => setOpenGymLogger({ active: false })}
            onSave={saveWorkout}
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
  highlight = false,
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
      className={`hit inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-all duration-150 active:scale-95 ${
        highlight
          ? "bg-tint-peach text-[#7c3f00] dark:text-[#ffb77d] hover:opacity-90"
          : "bg-container text-on-container hover:opacity-90"
      }`}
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

// Cashew Styled Interactive Weight Graph
function CashewWeightGraph({
  points,
  from,
  to,
  phases,
}: {
  points: WeighIn[];
  from: string;
  to: string;
  phases: Phase[];
}) {
  const [hoveredPoint, setHoveredPoint] = useState<WeighIn | null>(null);

  if (!points.length) {
    return (
      <div className="mt-4 rounded-[16px] bg-surface-muted p-10 text-center text-sm font-medium text-muted">
        No weigh-ins in this time range yet. Tap "Log weight" above to add your first reading.
      </div>
    );
  }

  const span = Math.max(1, daysBetween(from, to));
  const x = (d: string) => Math.min(100, Math.max(0, (daysBetween(from, d) / span) * 100));

  const minKg = Math.min(...points.map((p) => p.kg));
  const maxKg = Math.max(...points.map((p) => p.kg));
  const lo = Math.floor(minKg - 0.5);
  const hi = Math.ceil(maxKg + 0.5);
  const y = (v: number) => 12 + ((hi - v) / Math.max(1, hi - lo)) * 74;

  const pts = points.map((p) => `${x(p.day)},${y(p.kg)}`).join(" ");

  const bands = phases
    .filter((p) => p.startDate <= to && (!p.endDate || p.endDate >= from))
    .map((p) => ({
      p,
      a: x(p.startDate < from ? from : p.startDate),
      b: x(!p.endDate || p.endDate > to ? to : p.endDate),
    }));

  return (
    <div className="relative mt-4 flex flex-col">
      {/* Tooltip Header if a point is hovered */}
      <div className="h-6 text-right">
        {hoveredPoint ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-container px-3 py-0.5 text-xs font-bold text-on-container animate-in fade-in">
            {nice(hoveredPoint.day)}: {kg(hoveredPoint.kg)} kg
            {hoveredPoint.fatPct != null ? ` · ${hoveredPoint.fatPct}% fat` : ""}
          </span>
        ) : null}
      </div>

      <div className="relative h-48 w-full" aria-label={`Weight trend from ${nice(from)} to ${nice(to)}`} role="img">
        {/* Diet Phase Bands */}
        {bands.map(({ p, a, b }) => (
          <div
            key={p.id}
            className="absolute inset-y-0 rounded-lg bg-tint-peach/40 border-l border-r border-dashed border-accent/40 transition-opacity"
            style={{ left: `${a}%`, width: `${Math.max(1, b - a)}%` }}
            title={`Diet: ${p.kcalPerDay.toLocaleString()} kcal/day`}
          >
            <span className="absolute left-2 top-2 whitespace-nowrap rounded-md bg-surface/90 px-1.5 py-0.5 text-[10px] font-bold text-fg shadow-sm backdrop-blur-sm">
              🥗 {p.kcalPerDay.toLocaleString()} kcal
            </span>
          </div>
        ))}

        {/* SVG Curve with Accent Fill and Smooth Stroke */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="cashewWeightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Area under curve */}
          {points.length > 1 && (
            <polygon
              points={`${x(points[0].day)},100 ${pts} ${x(points[points.length - 1].day)},100`}
              fill="url(#cashewWeightGrad)"
            />
          )}

          {/* Line */}
          <polyline
            points={pts}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Interactive Dots */}
        {points.map((p, idx) => {
          const isLatest = idx === points.length - 1;
          const isHovered = hoveredPoint?.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${nice(p.day)}: ${kg(p.kg)} kg`}
              onMouseEnter={() => setHoveredPoint(p)}
              onMouseLeave={() => setHoveredPoint(null)}
              onClick={() => setHoveredPoint(p)}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2 focus:outline-none"
              style={{ left: `${x(p.day)}%`, top: `${y(p.kg)}%` }}
            >
              <span
                className={`block rounded-full transition-transform ${
                  isHovered
                    ? "h-4 w-4 bg-accent ring-4 ring-container shadow-md scale-125"
                    : isLatest
                    ? "h-3.5 w-3.5 bg-accent ring-2 ring-surface shadow"
                    : "h-2.5 w-2.5 bg-surface border-2 border-accent shadow-sm"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Axis Labels */}
      <div className="mt-2 flex justify-between border-t border-line pt-2 text-[11px] font-semibold text-muted">
        <span>{nice(from)}</span>
        <span>{nice(to)}</span>
      </div>
    </div>
  );
}
