"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Droplet, FolderOpen, Home, NotebookPen, Paperclip, Scale, ScanLine, Upload, Utensils } from "@/components/icons/lucide";
import { pageEnter } from "@/lib/motion";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { Fab } from "@/components/ui/Fab";
import { addDays, daysBetween, localYmd } from "@/lib/taskDates";
import {
  currentPhase,
  FITNESS_FOLDER,
  suspectWeighIns,
  weighInStreak,
  weightOn,
  type Phase,
  type WeighIn,
} from "@/lib/fitnessLog";
import { HEALTH_DOC_TYPES } from "@/lib/fitnessSections";
import {
  DietForm,
  NoteForm,
  TargetForm,
  UploadForm,
  WeightForm,
  type DietFields,
  type ReportKind,
  type WeightFields,
} from "@/components/fitness/LogForms";
import { BIOMARKER_RANGES, getBiomarkerBadgeTokens } from "@/components/fitness/BiomarkerRanges";
import { HealthTrendCard } from "@/components/fitness/HealthTrendCard";
import { dateLocale } from "@/lib/displayState";
import { goalBand, reachDay, trendLine, TREND_METRICS, type Band, type TrendMetric, type TrendPoint } from "@/lib/fitnessTrend";
import { Tile } from "@/components/budget/cards";
import { AddCard, Change, DietCard, EmptyCard, kg, KindChip, MarkersCard, MetricCard, shortDay, TargetCard, type Kind } from "@/components/fitness/HomeCards";

// Fitness in Cashflow's shape: the header's Upload report and Log weight, tab pills, and Home with the trend chart,
// the latest measurements, the weight target, the running diet, the latest blood markers and four tiles. The other
// tabs list the records newest first by month (all of them, or one kind).

type Body = { id: string; date: string; weightKg: number | null; bodyFatPct: number | null; restingHeartRate: number | null };
type Goal = { id: string; metric: string; status: string; targetValue: number; targetMax: number | null };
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
type Tab = "home" | "timeline" | "weight" | "scans" | "blood" | "diets" | "notes";
type Section = Exclude<Tab, "home" | "timeline">;
const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "home", label: "Home", icon: <Home size={14} /> },
  { value: "timeline", label: "Timeline", icon: <CalendarDays size={14} /> },
  { value: "weight", label: "Weigh-ins", icon: <Scale size={14} /> },
  { value: "scans", label: "Body scans", icon: <ScanLine size={14} /> },
  { value: "blood", label: "Blood", icon: <Droplet size={14} /> },
  { value: "diets", label: "Diets", icon: <Utensils size={14} /> },
  { value: "notes", label: "Notes", icon: <NotebookPen size={14} /> },
];

type Dialog =
  | { kind: "weight"; row?: Body }
  | { kind: "upload"; type: ReportKind; choose?: boolean }
  | { kind: "diet"; phase?: Phase }
  | { kind: "note"; note?: Note }
  | { kind: "target"; metric: TrendMetric }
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
const docUrl = (id: string) => `/api/fitness/documents/${id}?inline=1`;
const docLabel = (t: string) => HEALTH_DOC_TYPES.find((o) => o.value === t)?.label ?? "Document";

export default function FitnessPage() {
  const [body, setBody] = useState<Body[]>([]);
  const [dexa, setDexa] = useState<Dexa[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<Tab>("home");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const get = async (url: string) => {
      const r = await fetch(url);
      return r.ok ? r.json() : [];
    };
    const [b, x, d, p, n, g] = await Promise.all([
      get("/api/fitness/body"),
      get("/api/fitness/dexa"),
      get("/api/fitness/documents"),
      get("/api/fitness/phases"),
      get("/api/fitness/notes"),
      get("/api/fitness/goals"),
    ]);
    setBody(b);
    setDexa(x);
    setDocs(d);
    setPhases(p);
    setNotes(n);
    setGoals(g);
    setLoading(false);
  }, []);

  useEffect(() => {
    setToday(localYmd());
    load();

    function handleWeight() { setDialog({ kind: "weight" }); }
    function handleNote() { setDialog({ kind: "note" }); }
    window.addEventListener("fitness:weight", handleWeight);
    window.addEventListener("fitness:note", handleNote);
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "weight") handleWeight();
    if (params.get("action") === "note") handleNote();
    return () => {
      window.removeEventListener("fitness:weight", handleWeight);
      window.removeEventListener("fitness:note", handleNote);
    };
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
  const current = today ? currentPhase(phases, today) : null;
  const filesOf = (ref: string) => docs.filter((d) => d.ownerRef === ref);

  // What the trajectory card draws. Weigh-ins flagged as typos stay out of it, and body fat also comes from scans.
  const series = useMemo<Record<TrendMetric, TrendPoint[]>>(() => ({
    weight: weighIns.filter((w) => !suspect.has(w.id)).map((w) => ({ id: w.id, day: w.day, value: w.kg })),
    body_fat: [
      ...weighIns.flatMap((w) => (w.fatPct != null ? [{ id: w.id, day: w.day, value: w.fatPct }] : [])),
      ...dexa.flatMap((x) => (x.bodyFatPct != null ? [{ id: x.id, day: day(x.scanDate), value: x.bodyFatPct }] : [])),
    ],
    resting_hr: body.flatMap((b) => (b.restingHeartRate != null ? [{ id: b.id, day: day(b.date), value: b.restingHeartRate }] : [])),
  }), [weighIns, suspect, dexa, body]);
  const goalFor = (metric: TrendMetric) => goals.find((g) => g.metric === metric && g.status === "active");
  const bands = useMemo(() => {
    const found: Partial<Record<TrendMetric, Band>> = {};
    for (const metric of Object.keys(TREND_METRICS) as TrendMetric[]) {
      const goal = goals.find((g) => g.metric === metric && g.status === "active");
      if (goal) found[metric] = goalBand(goal);
    }
    return found;
  }, [goals]);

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
    const payload = {
      date: f.date,
      weightKg: Number(f.weightKg),
      bodyFatPct: f.bodyFatPct.trim() ? Number(f.bodyFatPct) : null,
      restingHeartRate: f.restingHeartRate.trim() ? Number(f.restingHeartRate) : null,
    };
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
    // Into the account's own Google Drive (ADR 0011); without one, the upload says to connect it first.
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

  async function saveNote(f: { date: string; text: string }, note?: Note) {
    const r = await send("/api/fitness/notes", note ? "PATCH" : "POST", note ? { id: note.id, ...f } : f);
    if (!r.ok) return r.error;
    setDialog(null);
    setToast(note ? "Note updated." : "Note added.");
    load();
    return null;
  }

  async function saveTarget(metric: TrendMetric, band: Band) {
    const values = { targetValue: band.low, targetMax: band.high };
    const goal = goalFor(metric);
    const r = goal
      ? await send("/api/fitness/goals", "PATCH", { id: goal.id, ...values })
      : await send("/api/fitness/goals", "POST", { title: `${TREND_METRICS[metric].label} target`, metric, status: "active", ...values });
    if (!r.ok) return r.error;
    setDialog(null);
    setToast("Target band saved.");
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
  type Item = { key: string; day: string; order: number; kind: Section; node: React.ReactNode };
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
            kind={off ? "off" : "weight"}
            title={off ? "Weigh-in looks off" : "Weigh-in"}
            subtitle={
              off
                ? `${nice(w.day)} · far from surrounding weigh-ins. Tap to fix or delete.`
                : `${nice(w.day)}${w.fatPct != null ? ` · body fat ${w.fatPct}%` : ""}${row.restingHeartRate != null ? ` · resting ${row.restingHeartRate} bpm` : ""}`
            }
            onClick={() => setDialog({ kind: "weight", row })}
            badge={<span className={`text-[15px] font-extrabold tabular-nums ${off ? "text-expense" : ""}`}>{kg(w.kg)} kg</span>}
          />
        ),
      });
    }
    for (const x of dexa) {
      const files = filesOf(`dexa:${x.id}`);
      const facts = [
        x.facility,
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
            kind="scan"
            title="DEXA body scan"
            subtitle={`${nice(day(x.scanDate))}${facts ? ` · ${facts}` : ""}`}
            files={files}
            badge={x.bodyFatPct != null ? <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-bold tabular-nums">{x.bodyFatPct}% fat</span> : undefined}
          />
        ),
      });
    }
    for (const d of docs.filter((d) => !d.ownerRef || !/^(dexa|diet):/.test(d.ownerRef))) {
      const isBlood = d.docType === "blood_test";
      const markers = isBlood ? markersOf(d) : null;
      const chips = markers ? (
        <span className="mt-1 flex flex-wrap gap-1.5">
          {Object.entries(markers).map(([k, val]) => {
            const def = BIOMARKER_RANGES[k];
            if (!def) return null;
            const res = def.evaluate(val);
            const tok = getBiomarkerBadgeTokens(res.status);
            return (
              <span key={k} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${tok.badgeClass}`} title={`${def.name}: ${val} ${def.unit} (${res.note})`}>
                <span className={`h-1.5 w-1.5 rounded-full ${tok.dotClass}`} />
                <span>{def.name}: {val} {def.unit}</span>
                <span className="opacity-80">· {res.badgeLabel}</span>
              </span>
            );
          })}
        </span>
      ) : null;

      list.push({
        key: `d${d.id}`,
        day: day(d.docDate) || day(d.createdAt),
        order: 1,
        kind: isBlood ? "blood" : "scans",
        node: (
          <TimelineRow
            kind={isBlood ? "blood" : "scan"}
            title={d.title}
            subtitle={`${nice(day(d.docDate) || day(d.createdAt))} · ${docLabel(d.docType)} · ${d.fileName.split(".").pop()?.toUpperCase()}`}
            chips={chips}
            href={docUrl(d.id)}
            action={
              <button
                type="button"
                onClick={() => remove(`/api/fitness/documents/${d.id}`, `"${d.title}"`, true)}
                className="hit rounded-full px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-expense/10 hover:text-expense"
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
      const running = current?.id === p.id;
      list.push({
        key: `ps${p.id}`,
        day: p.startDate,
        order: 0,
        kind: "diets",
        node: (
          <TimelineRow
            kind="diet"
            title={`Diet started · ${p.kcalPerDay.toLocaleString(dateLocale())} kcal/day`}
            subtitle={`${nice(p.startDate)} · ${p.endDate ? `until ${nice(p.endDate)}` : "no end date"}${p.notes ? ` · ${p.notes}` : ""}`}
            onClick={() => setDialog({ kind: "diet", phase: p })}
            files={files}
            badge={running ? <span className="rounded-full bg-container px-2.5 py-1 text-xs font-bold text-on-container">Running</span> : undefined}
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
              kind="diet"
              title={`Diet ended · ${p.kcalPerDay.toLocaleString(dateLocale())} kcal/day`}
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
        node: <TimelineRow kind="note" title="Note" subtitle={nice(n.date)} text={n.text} onClick={() => setDialog({ kind: "note", note: n })} />,
      });
    }
    return list.sort((a, b) => b.day.localeCompare(a.day) || b.order - a.order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, weighIns, suspect, body, dexa, docs, phases, notes, current]);

  const shownItems = useMemo(() => (tab === "home" || tab === "timeline" ? items : items.filter((it) => it.kind === tab)), [items, tab]);

  // ---- Home ----
  const latestOf = (metric: TrendMetric) => [...series[metric]].sort((a, b) => a.day.localeCompare(b.day)).at(-1) ?? null;
  const lastWeight = latestOf("weight");
  const weekBefore = lastWeight ? [...series.weight].sort((a, b) => b.day.localeCompare(a.day)).find((p) => p.day <= addDays(lastWeight.day, -7) && p.day >= addDays(lastWeight.day, -14)) : undefined;
  const lastFat = latestOf("body_fat");
  const fatScan = lastFat ? dexa.find((x) => x.id === lastFat.id) : undefined;
  const lastHr = latestOf("resting_hr");
  const leanScan = [...dexa].filter((x) => x.leanMassKg != null).sort((a, b) => b.scanDate.localeCompare(a.scanDate))[0];
  // Where the weight target is measured from: the weight when the running diet started, else the first trusted
  // weigh-in in the last 90 days.
  const trusted = weighIns.filter((w) => !suspect.has(w.id)).sort((a, b) => a.day.localeCompare(b.day));
  const startWeight = !today ? null : current
    ? (weightOn(weighIns, current.startDate, suspect) ?? trusted.find((w) => w.day >= current.startDate) ?? null)
    : (trusted.find((w) => w.day >= addDays(today, -90)) ?? null);
  const line = today ? trendLine(series.weight, today) : null;
  const weightBand = bands.weight;
  // Which way is good: down above the target band, up below it, neither inside it or without one.
  const wantDown = !weightBand || !lastWeight ? null : lastWeight.value > weightBand.high ? true : lastWeight.value < weightBand.low ? false : null;
  const reach = weightBand && lastWeight && line ? reachDay(line.slope, lastWeight.value, weightBand, today) : null;
  const latestBlood = docs
    .filter((d) => d.docType === "blood_test" && markersOf(d))
    .sort((a, b) => (day(b.docDate) || day(b.createdAt)).localeCompare(day(a.docDate) || day(a.createdAt)))[0];
  const lastScanDay = [...dexa.map((x) => day(x.scanDate)), ...docs.filter((d) => d.docType === "dexa_report").map((d) => day(d.docDate) || day(d.createdAt))].filter((d) => d <= today).sort().at(-1);
  // Weigh-ins that look like typos count for neither (they're in To check).
  const monthCount = trusted.filter((w) => w.day.slice(0, 7) === today.slice(0, 7)).length;
  const streak = today ? weighInStreak(trusted.map((w) => w.day), today) : 0;
  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

  const tabAction: Partial<Record<Tab, { label: string; icon: React.ReactNode; open: () => void }>> = {
    weight: { label: "Log weight", icon: <Scale size={14} />, open: () => setDialog({ kind: "weight" }) },
    scans: { label: "Upload DEXA", icon: <ScanLine size={14} />, open: () => setDialog({ kind: "upload", type: "dexa_report" }) },
    blood: { label: "Upload blood report", icon: <Droplet size={14} />, open: () => setDialog({ kind: "upload", type: "blood_test" }) },
    diets: { label: current ? "Edit diet" : "Start a diet", icon: <Utensils size={14} />, open: () => setDialog({ kind: "diet", phase: current ?? undefined }) },
    notes: { label: "Add note", icon: <NotebookPen size={14} />, open: () => setDialog({ kind: "note" }) },
  };
  const action = tabAction[tab];

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col">
      <PageHeader
        title="Fitness"
        subtitle="Weigh-ins, body scans, blood tests, diets and notes."
        actions={
          <div className="flex items-center gap-2 max-md:hidden">
            <button type="button" onClick={() => setDialog({ kind: "upload", type: "dexa_report", choose: true })} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[13px] font-bold"><Upload size={15} /> Upload report</button>
            <button type="button" onClick={() => setDialog({ kind: "weight" })} className="inline-flex h-10 items-center rounded-xl bg-fg px-4 text-[13px] font-bold text-[var(--bg)]">Log weight</button>
          </div>
        }
      />

      <div className="flex flex-col gap-5 p-5 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><FilterPills<Tab> value={tab} onChange={setTab} options={TABS} wrap /></div>
          <a href={recordsHref(FITNESS_FOLDER)} aria-label="Files › Records › Fitness" title="Every report and diet plan is kept in Files › Records › Fitness"
            className="hit grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-muted text-muted transition-colors hover:bg-container hover:text-on-container">
            <FolderOpen size={17} />
          </a>
        </div>

        {loading || !today ? (
          <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading...</p>
        ) : tab === "home" ? (
          <>
            <HealthTrendCard series={series} goals={bands} today={today} onSetTarget={(metric) => setDialog({ kind: "target", metric })} />

            <ul className={`-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] ${lastWeight || lastFat || lastHr || leanScan ? "" : "max-md:hidden"}`} aria-label="Latest measurements">
              {lastWeight && (
                <MetricCard title="Weight" value={kg(lastWeight.value)} unit="kg" kind="weight" onOpen={() => setTab("weight")}
                  note={weekBefore ? <><Change value={lastWeight.value - weekBefore.value} unit="kg" wantDown={wantDown} /> in a week</> : `Logged ${shortDay(lastWeight.day)}`} />
              )}
              {lastFat && <MetricCard title="Body fat" value={kg(lastFat.value)} unit="%" kind="scan" onOpen={() => setTab(fatScan ? "scans" : "weight")} note={`${fatScan ? "DEXA" : "Scale"} · ${shortDay(lastFat.day)}`} />}
              {lastHr && <MetricCard title="Resting heart rate" value={kg(lastHr.value)} unit="bpm" kind="heart" onOpen={() => setTab("weight")} note={shortDay(lastHr.day)} />}
              {leanScan && <MetricCard title="Lean mass" value={kg(leanScan.leanMassKg!)} unit="kg" kind="scan" onOpen={() => setTab("scans")} note={`DEXA · ${shortDay(day(leanScan.scanDate))}`} />}
              <AddCard label="Log weight" onClick={() => setDialog({ kind: "weight" })} />
            </ul>

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-4">
                {!weightBand ? (
                  <EmptyCard text="No weight target yet." action="Set a target band" onClick={() => setDialog({ kind: "target", metric: "weight" })} />
                ) : !lastWeight || !startWeight ? (
                  <EmptyCard text={`Target ${weightBand.low}–${weightBand.high} kg. Log a weigh-in to see how far you are.`} action="Log weight" onClick={() => setDialog({ kind: "weight" })} />
                ) : (
                  <TargetCard band={weightBand} start={startWeight.kg} now={lastWeight.value} today={today} diet={current} reach={reach} onEdit={() => setDialog({ kind: "target", metric: "weight" })} />
                )}
                {current ? (
                  <DietCard diet={current} today={today} files={filesOf(`diet:${current.id}`).length} onOpen={() => setDialog({ kind: "diet", phase: current })}
                    change={lastWeight && startWeight ? lastWeight.value - startWeight.kg : null} wantDown={wantDown} />
                ) : (
                  <EmptyCard text="No diet running." action="Start a diet" onClick={() => setDialog({ kind: "diet" })} />
                )}
              </div>
              {latestBlood ? (
                <MarkersCard title={latestBlood.title} day={day(latestBlood.docDate) || day(latestBlood.createdAt)} markers={markersOf(latestBlood)!} onUpload={() => setDialog({ kind: "upload", type: "blood_test" })} />
              ) : (
                <EmptyCard text="Blood markers show here once a blood report has its values typed in." action="Upload a blood report" onClick={() => setDialog({ kind: "upload", type: "blood_test" })} />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile title="Weigh-ins" value={`${monthCount}`} note="this month" onOpen={() => setTab("weight")} />
              <Tile title="Streak" value={plural(streak, "day")} note="of weigh-ins in a row" onOpen={() => setTab("weight")} />
              <Tile title="Last scan" value={!lastScanDay ? "None" : lastScanDay === today ? "Today" : plural(daysBetween(lastScanDay, today), "day")} note={!lastScanDay ? "Upload a DEXA report" : lastScanDay === today ? shortDay(lastScanDay) : `ago · ${shortDay(lastScanDay)}`} onOpen={() => setTab("scans")} />
              <Tile title="To check" value={`${suspect.size}`} note={suspect.size ? `weigh-in${suspect.size === 1 ? " looks" : "s look"} off` : "Nothing looks off"} tone={suspect.size ? "text-expense" : ""} onOpen={() => setTab("weight")} />
            </div>
          </>
        ) : (
          <>
            {action && (
              <div className="flex justify-end">
                <button type="button" onClick={action.open} className="hit inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg hover:bg-container/60">{action.icon} {action.label}</button>
              </div>
            )}
            <section aria-label={TABS.find((t) => t.value === tab)?.label} className="rounded-card bg-surface px-5 pb-3 pt-1 shadow-card">
              {shownItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">Nothing here yet.</p>
              ) : (
                shownItems.map((it, i) => {
                  const month = monthOf(it.day);
                  return (
                    <div key={it.key}>
                      {(i === 0 || monthOf(shownItems[i - 1].day) !== month) && <h3 className="pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{month}</h3>}
                      {it.node}
                    </div>
                  );
                })
              )}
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
                    restingHeartRate: dialog.row.restingHeartRate != null ? String(dialog.row.restingHeartRate) : "",
                  }
                : { date: today, weightKg: "", bodyFatPct: "", restingHeartRate: "" }
            }
            onSubmit={(f) => saveWeight(f, dialog.row)}
            onDelete={dialog.row ? () => remove(`/api/fitness/body?id=${dialog.row!.id}`, "this weigh-in") : undefined}
            onClose={() => setDialog(null)}
          />
        )}

        {dialog?.kind === "upload" && (
          <UploadForm kind={dialog.type} choose={dialog.choose} today={today} onSubmit={uploadReport} onClose={() => setDialog(null)} />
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

        {dialog?.kind === "target" && (() => {
          const goal = goalFor(dialog.metric);
          return (
            <TargetForm
              label={TREND_METRICS[dialog.metric].label}
              unit={TREND_METRICS[dialog.metric].unit}
              initial={bands[dialog.metric] ?? TREND_METRICS[dialog.metric].standardBand}
              onSubmit={(band) => saveTarget(dialog.metric, band)}
              onDelete={goal ? () => remove(`/api/fitness/goals?id=${goal.id}`, "this target band") : undefined}
              onClose={() => setDialog(null)}
            />
          );
        })()}

        <Fab label="Log weight" tone="inverse" phoneOnly onClick={() => setDialog({ kind: "weight" })} />

        {toast && (
          <div role="status" className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-5 py-2.5 text-sm font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const monthOf = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" });

// A blood report's markers, typed in when it was uploaded (kept in ownerRef as biomarkers:{...}).
function markersOf(d: Doc): Record<string, number> | null {
  if (!d.ownerRef?.startsWith("biomarkers:")) return null;
  try {
    const parsed = JSON.parse(d.ownerRef.slice(11)) as Record<string, number>;
    return Object.keys(parsed).some((k) => BIOMARKER_RANGES[k]) ? parsed : null;
  } catch {
    return null;
  }
}

// A record in the timeline: its round picture, what it is, and its figure or tag at the right.
function TimelineRow({
  kind,
  title,
  subtitle,
  text,
  badge,
  chips,
  files,
  onClick,
  href,
  action,
}: {
  kind: Kind;
  title: string;
  subtitle: string;
  text?: string;
  badge?: React.ReactNode;
  chips?: React.ReactNode;
  files?: { id: string; title: string }[];
  onClick?: () => void;
  href?: string;
  action?: React.ReactNode;
}) {
  const content = (
    <>
      <KindChip kind={kind} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold" title={title}>{title}</span>
        <span className="block text-xs text-muted [overflow-wrap:anywhere]">{subtitle}</span>
        {chips}
        {text && <span className="mt-1 block whitespace-pre-wrap text-sm text-fg [overflow-wrap:anywhere]">{text}</span>}
      </span>
      {badge && <span className="shrink-0 self-center">{badge}</span>}
    </>
  );
  const rowClasses = "flex w-full min-w-0 items-start gap-3 rounded-2xl px-1 py-2.5 text-start transition-colors hover:bg-surface-muted/60";

  return (
    <div className="border-t border-line first:border-t-0">
      <div className="flex items-center gap-2">
        {href ? (
          <a href={href} target="_blank" rel="noopener" className={rowClasses}>{content}</a>
        ) : onClick ? (
          <button type="button" onClick={onClick} className={rowClasses}>{content}</button>
        ) : (
          <div className={rowClasses}>{content}</div>
        )}
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {files && files.length > 0 && (
        <div className="-mt-1 flex flex-wrap gap-1.5 pb-2.5 ps-[3.25rem]">
          {files.map((f) => (
            <a key={f.id} href={docUrl(f.id)} target="_blank" rel="noopener"
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg transition-colors hover:border-accent hover:text-accent">
              <Paperclip size={12} className="shrink-0" />
              <span className="truncate">{f.title}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
