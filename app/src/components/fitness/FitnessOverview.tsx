"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { listContainer, listItem } from "@/lib/motion";
import type { DocumentDto, Row } from "@/lib/bankingSections";
import { GOAL_METRICS, HEALTH_DOC_TYPES, INTENSITIES, WORKOUT_TYPES, average, daysAgo, goalProgress, newest, since, typeLabel, type FitnessKey } from "@/lib/fitnessSections";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { StyleChartCard, type ChartCell } from "@/components/charts/StyleChartCard";
import { useChartStyle } from "@/components/charts/useChartStyle";
import type { DietPlan } from "./DietPlanView";
import { AppleActivityRings } from "./AppleActivityRings";
import { HydrationWave } from "./HydrationWave";

type Tab = FitnessKey | "overview" | "diet" | "documents";
type Data = { workouts: Row[]; body: Row[]; daily: Row[]; dexa: Row[]; goals: Row[]; documents: DocumentDto[]; plan: DietPlan | null };

// One colour per workout type and intensity, shared by the chart and the lists.
const TYPE_COLORS: Record<string, string> = {
  push: "#b0763a", pull: "#2b8fff", legs: "#ff6b2c", upper: "#c2185b", lower: "#ffa416", full_body: "#00b37e",
  cardio: "#e0457b", hiit: "#d3403a", yoga: "#1fb5c9", sport: "#8a6d3b", walk: "#7cb342", other: "#94a3b8",
};
const INTENSITY_COLORS: Record<string, string> = { easy: "#7cc9a4", moderate: "#ffa416", hard: "#d3403a" };
const GOAL_LOOK: Record<string, { from: string; to: string; icon: IconName }> = {
  weight: { from: "#5fa3b8", to: "#1f5f73", icon: "weight" }, body_fat: { from: "#ff9152", to: "#e04a05", icon: "scan" },
  workouts_per_week: { from: "#1fe0a6", to: "#00885e", icon: "fitness" }, steps: { from: "#5fb0ff", to: "#0063d6", icon: "activity" },
  protein: { from: "#ffc355", to: "#e07f00", icon: "target" }, sleep: { from: "#4f8bd9", to: "#1d4f8f", icon: "clock" }, custom: { from: "#ff7eb3", to: "#c2185b", icon: "trophy" },
};
const grad = (from: string, to: string) => `linear-gradient(140deg, ${from}, ${to})`;
const day = (r: Row, key = "date") => String(r[key] ?? "").slice(0, 10);
const short = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const r1 = (v: number) => Math.round(v * 10) / 10;
const minutes = (rows: Row[]) => rows.reduce((t, r) => t + (Number(r.durationMin) || 0), 0);
const firstNumber = (text: string | null | undefined) => { const m = text?.match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };

async function load(): Promise<Data> {
  const get = async (url: string) => { const r = await fetch(url); return r.ok ? r.json() : null; };
  const [workouts, body, daily, dexa, goals, documents, plan] = await Promise.all(
    ["workouts", "body", "daily", "dexa", "goals", "documents", "diet"].map((s) => get(`/api/fitness/${s}`)),
  );
  return { workouts: workouts ?? [], body: body ?? [], daily: daily ?? [], dexa: dexa ?? [], goals: goals ?? [], documents: documents ?? [], plan };
}

// Weight and body fat come from both manual measurements and DEXA scans; the newest wins.
function measured(data: Data, key: "weightKg" | "bodyFatPct") {
  return [...data.body.map((r) => ({ date: day(r), value: r[key] })), ...data.dexa.map((r) => ({ date: day(r, "scanDate"), value: r[key] }))]
    .filter((x): x is { date: string; value: number } => typeof x.value === "number")
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Where each goal stands right now, from the logs (custom goals use the value typed on the goal).
function goalState(data: Data, goal: Row) {
  const week = since(data.daily, 7);
  const series = goal.metric === "weight" ? measured(data, "weightKg") : goal.metric === "body_fat" ? measured(data, "bodyFatPct") : null;
  const current: number | null =
    series ? series.at(-1)?.value ?? null
    : goal.metric === "workouts_per_week" ? since(data.workouts, 7).length
    : goal.metric === "steps" ? average(week, "steps")
    : goal.metric === "protein" ? average(week, "proteinG")
    : goal.metric === "sleep" ? average(week, "sleepHours")
    : goal.currentValue ?? null;
  const start: number | null = goal.startValue ?? series?.[0]?.value ?? null;
  return { current, start, pct: goal.status === "achieved" ? 1 : goalProgress(start, current, goal.targetValue) };
}

// Consecutive days with a workout, counting back from today (or yesterday, if today has none yet).
function streak(workouts: Row[]) {
  const days = new Set(workouts.map((r) => day(r)));
  let n = 0, back = days.has(daysAgo(0)) ? 0 : 1;
  while (days.has(daysAgo(back))) { n += 1; back += 1; }
  return n;
}

function targets(data: Data) {
  const active = (metric: string) => data.goals.find((g) => g.status === "active" && g.metric === metric);
  return {
    workouts: active("workouts_per_week")?.targetValue ?? 4,
    protein: active("protein")?.targetValue ?? data.plan?.proteinG ?? 120,
    sleep: active("sleep")?.targetValue ?? 8,
    water: firstNumber(data.plan?.water) ?? 3,
    steps: active("steps")?.targetValue ?? 10000,
    weightGoal: active("weight")?.targetValue ?? null,
  };
}

function chartCell(data: Data): ChartCell {
  const month = since(data.workouts, 30), week = since(data.daily, 7), t = targets(data);
  const byType = WORKOUT_TYPES.map((o) => ({ name: o.label, value: minutes(month.filter((r) => r.type === o.value)), color: TYPE_COLORS[o.value] }));
  const byIntensity = INTENSITIES.map((o) => ({ name: o.label, value: minutes(month.filter((r) => r.intensity === o.value)), color: INTENSITY_COLORS[o.value] }));
  const weights = measured(data, "weightKg").slice(-12);
  const gauge = (label: string, value: number | null, target: number, text: (v: number) => string, color: string) => ({ label, pct: value === null ? 0 : value / target, value: value === null ? "—" : text(value), color });
  const doneGoals = data.goals.filter((g) => g.status === "achieved").length;
  return {
    currency: "Last 30 days",
    format: (v) => `${Math.round(v)} min`,
    slices: byType,
    centerLabel: "active minutes, 30 days",
    trend: {
      labels: weights.map((w) => short(w.date)),
      series: [
        { name: "Weight", color: "var(--accent)", values: weights.map((w) => w.value), fill: true },
        ...(t.weightGoal !== null && weights.length ? [{ name: "Goal", color: "#00b37e", values: weights.map(() => t.weightGoal as number), dashed: true }] : []),
      ],
      format: (v) => `${r1(v)} kg`,
      note: "Weight from your measurements and DEXA scans, last 12 entries.",
    },
    gauges: [
      gauge("Workouts / week", since(data.workouts, 7).length, t.workouts, (v) => `${v} of ${t.workouts}`, "var(--accent)"),
      gauge("Protein", average(week, "proteinG"), t.protein, (v) => `${Math.round(v)} / ${t.protein} g`, "#ffa416"),
      gauge("Sleep", average(week, "sleepHours"), t.sleep, (v) => `${r1(v)} / ${t.sleep} h`, "#1d4f8f"),
      gauge("Water", average(week, "waterLiters"), t.water, (v) => `${r1(v)} / ${t.water} L`, "#2b8fff"),
      gauge("Steps", average(week, "steps"), t.steps, (v) => `${Math.round(v / 100) / 10}k / ${t.steps / 1000}k`, "#00b37e"),
      { label: "Goals achieved", pct: data.goals.length ? doneGoals / data.goals.length : 0, value: data.goals.length ? `${doneGoals} of ${data.goals.length}` : "—", color: "#e0457b" },
    ],
    sankey: { left: byIntensity, right: byType, note: "Minutes by intensity, flowing to workout type (last 30 days). Gauges use 7-day averages." },
  };
}

function Panel({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

const Open = ({ onClick, label = "Open" }: { onClick: () => void; label?: string }) => <button onClick={onClick} className="hit text-xs font-medium text-accent">{label}</button>;

export function FitnessOverview({ onGoto }: { onGoto: (tab: Tab) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [style, setStyle] = useChartStyle("fitness");
  useEffect(() => { load().then(setData); }, []);

  if (!data) return <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading overview...</p>;

  const t = targets(data);
  const week = since(data.workouts, 7), week7 = since(data.daily, 7);
  const ringPct = Math.min(1, week.length / t.workouts);
  const weights = measured(data, "weightKg");
  const latestWeight = weights.at(-1) ?? null;
  const monthAgo = [...weights].reverse().find((w) => w.date <= daysAgo(30)) ?? weights[0];
  const change = latestWeight && monthAgo && monthAgo !== latestWeight ? r1(latestWeight.value - monthAgo.value) : null;
  const fat = measured(data, "bodyFatPct").at(-1);
  const lastDexa = data.dexa[0];
  const hr = newest(data.body, "restingHeartRate");
  const logged30 = since(data.daily, 30).length;
  const sleep = average(week7, "sleepHours"), protein = average(week7, "proteinG");
  const r = 72, circumference = 2 * Math.PI * r;
  const today = daysAgo(0);
  const todayLog = data.daily.find((d) => day(d) === today);

  // Coming up: goal deadlines, and a follow-up DEXA about 90 days after the last one.
  const nextDexa = lastDexa ? new Date(Date.parse(day(lastDexa, "scanDate")) + 90 * 86400000).toISOString().slice(0, 10) : null;
  const coming = [
    ...data.goals.filter((g) => g.status === "active" && g.deadline).map((g) => ({ key: g.id, name: g.title, sub: GOAL_METRICS[g.metric]?.label ?? "Goal", date: day(g, "deadline"), icon: GOAL_LOOK[g.metric]?.icon ?? "target" })),
    ...(nextDexa ? [{ key: "dexa", name: "Follow-up DEXA scan", sub: `About 90 days after ${short(day(lastDexa, "scanDate"))}`, date: nextDexa, icon: "scan" as IconName }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const ownerLabel = (ref: string | null) => { if (!ref) return "General"; const [section, id] = ref.split(":"); const row = (data as unknown as Record<string, Row[]>)[section]?.find((x) => x.id === id); return row ? (row.title || (row.type ? typeLabel(row.type) : null) || day(row, row.scanDate ? "scanDate" : "date") || "Record") : "Record"; };

  const tiles: { label: string; value: string; sub: string; tab: Tab }[] = [
    { label: "Body fat", value: fat ? `${fat.value}%` : "—", sub: fat ? `measured ${short(fat.date)}` : "add a measurement or scan", tab: "body" },
    { label: "Lean mass", value: lastDexa?.leanMassKg != null ? `${lastDexa.leanMassKg} kg` : "—", sub: lastDexa ? `DEXA ${short(day(lastDexa, "scanDate"))}` : "from your DEXA scans", tab: "dexa" },
    { label: "Resting heart rate", value: hr ? `${hr.restingHeartRate} bpm` : "—", sub: hr ? `measured ${short(day(hr))}` : "add in Body", tab: "body" },
    { label: "Days logged", value: `${logged30} / 30`, sub: "daily log, last 30 days", tab: "daily" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Hero: Apple Health Activity Rings */}
      <div className="flex flex-col gap-6 rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)] sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex justify-center shrink-0">
          <AppleActivityRings
            movePct={t.workouts > 0 ? week.length / t.workouts : 0}
            exercisePct={minutes(week) / 150}
            standPct={(average(week7, "steps") ?? 0) / (t.steps || 10000)}
            moveLabel={`${week.length}/${t.workouts} Workouts`}
            exerciseLabel={`${minutes(week)}/150 Min`}
            standLabel={`${Math.round(average(week7, "steps") ?? 0).toLocaleString()} Steps`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">Weight{latestWeight ? ` · ${short(latestWeight.date)}` : ""}</p>
            <span className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[10px] font-mono font-medium text-rose-500">
              Apple Health Rings
            </span>
          </div>
          <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight">{latestWeight ? `${latestWeight.value} kg` : "—"}
            {change !== null && <span className={`ml-3 text-base font-semibold ${change > 0 ? "text-amber-700" : change < 0 ? "text-emerald-700" : "text-gray-500"}`}>{change > 0 ? "+" : ""}{change} kg since {short(monthAgo!.date)}</span>}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
            {[["Active minutes", `${minutes(week)} min`], ["Avg sleep", sleep !== null ? `${r1(sleep)} h` : "—"], ["Avg protein", protein !== null ? `${Math.round(protein)} g` : "—"], ["Streak", `${streak(data.workouts)} days`], ["Goals", `${data.goals.filter((g) => g.status === "active").length} active`]].map(([label, value]) => (
              <div key={label}><p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p><p className="text-lg font-semibold tabular-nums">{value}</p></div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {([["workouts", "add", "Log workout"], ["daily", "calendar", todayLog ? "Today's log" : "Log today"], ["body", "weight", "Measurements"], ["goals", "target", "Goals"]] as [Tab, IconName, string][]).map(([tab, icon, label]) => (
              <button key={tab} onClick={() => onGoto(tab)} className="flex items-center gap-1.5 rounded-lg border border-surface-muted px-3 py-1.5 text-xs font-medium hover:bg-surface-muted"><AppIcon name={icon} size={14} />{label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Body tiles & Hydration Tracker */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          {tiles.map((tile) => (
            <button key={tile.label} onClick={() => onGoto(tile.tab)} className="rounded-2xl border border-surface-muted bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{tile.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{tile.value}</p>
              <p className="text-xs text-gray-500">{tile.sub}</p>
            </button>
          ))}
        </div>
        <div className="lg:col-span-1">
          <HydrationWave currentLiters={Number(todayLog?.waterL ?? 1.8)} targetLiters={t.water} />
        </div>
      </div>

      {/* 3. The six-style chart */}
      <StyleChartCard title="Training & body" cells={[chartCell(data)]} style={style} onStyleChange={setStyle} />

      {/* 4. Goals */}
      <Panel title="Your goals" aside={<Open onClick={() => onGoto("goals")} label={data.goals.length ? "Manage" : "Add a goal"} />}>
        {data.goals.length === 0 ? <p className="text-sm text-gray-500">No goals yet. A goal for weight, body fat, workouts, steps, protein or sleep is measured from your logs automatically.</p> : (
          <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 [perspective:900px] sm:grid-cols-2 xl:grid-cols-3">
            {data.goals.map((g) => {
              const look = GOAL_LOOK[g.metric] ?? GOAL_LOOK.custom, unit = GOAL_METRICS[g.metric]?.unit ?? "", s = goalState(data, g);
              const fmt = (v: number | null) => (v === null ? "—" : `${g.metric === "steps" ? Math.round(v).toLocaleString("en-US") : r1(v)} ${unit}`.trim());
              return (
                <motion.button type="button" key={g.id} variants={listItem} onClick={() => onGoto("goals")} aria-label={`Open goal ${g.title}`}
                  className={`anim-lift relative flex min-h-[160px] w-full flex-col justify-between overflow-hidden rounded-2xl p-4 text-left text-white shadow-[0_18px_40px_color-mix(in_oklab,var(--text)_18%,transparent)] ${g.status === "paused" ? "opacity-60" : ""}`}
                  style={{ background: grad(look.from, look.to) }}>
                  <span className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/20 blur-2xl" />
                  <span className="relative flex items-start justify-between gap-3">
                    <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{g.title}</span><span className="block truncate text-[10.5px] font-semibold uppercase tracking-wider opacity-80">{GOAL_METRICS[g.metric]?.label}{g.status !== "active" ? ` · ${g.status}` : ""}</span></span>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/25"><AppIcon name={look.icon} size={19} /></span>
                  </span>
                  <span className="relative block">
                    <span className="flex items-baseline justify-between gap-3"><span className="text-2xl font-semibold tabular-nums tracking-tight">{fmt(s.current)}</span><span className="text-xs opacity-90">target {fmt(g.targetValue)}</span></span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/30"><span className="anim-grow block h-1.5 rounded-full bg-white" style={{ width: `${(s.pct ?? 0) * 100}%` }} /></span>
                    <span className="mt-2 flex justify-between gap-3 text-[11.5px] opacity-90"><span>{s.pct === null ? "No data yet" : `${Math.round(s.pct * 100)}% there`}</span><span>{g.deadline ? `by ${short(day(g, "deadline"))}` : ""}</span></span>
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </Panel>

      {/* 5. Two columns */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel title="Recent workouts" aside={<Open onClick={() => onGoto("workouts")} label={`All ${data.workouts.length}`} />}>
            {data.workouts.length === 0 ? <p className="text-sm text-gray-500">No workouts yet.</p> : data.workouts.slice(0, 6).map((w) => (
              <div key={w.id} className="flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0">
                <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: TYPE_COLORS[w.type] ?? TYPE_COLORS.other }} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{typeLabel(w.type)}</span><span className="block truncate text-xs text-gray-500">{[short(day(w)), INTENSITIES.find((o) => o.value === w.intensity)?.label, w.distanceKm != null && `${w.distanceKm} km`].filter(Boolean).join(" · ")}</span></span>
                <span className="text-sm font-medium tabular-nums">{w.durationMin} min</span>
              </div>
            ))}
          </Panel>

          <Panel title="Latest DEXA scan" aside={<Open onClick={() => onGoto("dexa")} label={data.dexa.length ? `All ${data.dexa.length}` : "Add a scan"} />}>
            {!lastDexa ? <p className="text-sm text-gray-500">No DEXA scans yet. Add one to track body fat, lean mass and bone density over time.</p> : (
              <>
                <p className="mb-3 text-xs text-gray-500">{[short(day(lastDexa, "scanDate")), lastDexa.facility].filter(Boolean).join(" · ")}</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                  {([["Body fat", lastDexa.bodyFatPct, "%"], ["Lean mass", lastDexa.leanMassKg, " kg"], ["Fat mass", lastDexa.fatMassKg, " kg"], ["Visceral fat", lastDexa.visceralFatMassKg, " kg"], ["Bone density", lastDexa.boneMineralDensity, " g/cm²"], ["RMR", lastDexa.restingMetabolicRateKcal, " kcal"]] as [string, number | null, string][])
                    .filter(([, v]) => v != null).map(([label, v, unit]) => <div key={label}><dt className="text-xs text-gray-500">{label}</dt><dd className="font-semibold tabular-nums">{v}{unit}</dd></div>)}
                </dl>
              </>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel title="Today" aside={<Open onClick={() => onGoto(data.plan ? "diet" : "daily")} label={data.plan ? "Diet plan" : "Daily log"} />}>
            {(() => {
              const rows: [string, number | null, number | null, string][] = [["Calories", todayLog?.caloriesIn ?? null, data.plan?.kcal ?? null, "kcal"], ["Protein", todayLog?.proteinG ?? null, t.protein, "g"], ["Water", todayLog?.waterLiters ?? null, t.water, "L"], ["Steps", todayLog?.steps ?? null, t.steps, ""]];
              return rows.map(([label, value, target, unit]) => (
                <div key={label} className="mb-3">
                  <div className="mb-1 flex justify-between text-sm"><span className="text-gray-500">{label}</span><span className="font-medium tabular-nums">{value === null ? "—" : value.toLocaleString("en-US")}{target ? ` / ${target.toLocaleString("en-US")}` : ""} {unit}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted"><div className="anim-grow h-2 rounded-full bg-accent" style={{ width: `${value && target ? Math.min(100, (value / target) * 100) : 0}%` }} /></div>
                </div>
              ));
            })()}
            {!todayLog && <button onClick={() => onGoto("daily")} className="hit text-xs font-medium text-accent">Nothing logged today. Add today&apos;s log</button>}
          </Panel>

          <Panel title="Coming up" aside={<span className="text-xs text-gray-500">{coming.length} dates</span>}>
            {coming.length === 0 ? <p className="text-sm text-gray-500">No goal deadlines or scans due.</p> : coming.map((x) => {
              const overdue = x.date < today;
              return (
                <div key={x.key} className={`flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0 ${overdue ? "rounded-xl border-transparent bg-red-50 px-2 text-red-800" : ""}`}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted"><AppIcon name={x.icon} size={15} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.name}</span><span className="block truncate text-xs opacity-75">{x.sub}</span></span>
                  <span className="text-right text-xs">{overdue ? <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">overdue</span> : short(x.date)}</span>
                </div>
              );
            })}
          </Panel>

          <Panel title="Recent documents" aside={<Open onClick={() => onGoto("documents")} label={`All ${data.documents.length}`} />}>
            {data.documents.length === 0 ? <p className="text-sm text-gray-500">No documents yet.</p> : data.documents.slice(0, 4).map((d) => (
              <a key={d.id} href={`/api/fitness/documents/${d.id}`} className="flex items-center gap-3 border-t border-surface-muted py-2 first:border-t-0 hover:text-accent">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted"><AppIcon name="document" size={14} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.title}</span><span className="block truncate text-xs text-gray-500">{ownerLabel(d.ownerRef)}</span></span>
                <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-gray-500">{HEALTH_DOC_TYPES.find((x) => x.value === d.docType)?.label ?? d.docType}</span>
              </a>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
