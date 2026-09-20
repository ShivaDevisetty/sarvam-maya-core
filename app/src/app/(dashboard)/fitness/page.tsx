"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Activity, ChevronDown, Dumbbell, Scale, ScanLine, Trash2 } from "lucide-react";
import { formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { DEXA_NUMBER_FIELDS } from "@/lib/dexaFields";
import { WORKOUT_TYPES } from "@/lib/fitnessTypes";
import { Card } from "@/components/ui/Card";
import { IconChip } from "@/components/ui/IconChip";
import { StatTile } from "@/components/ui/StatTile";

interface FitnessEntry {
  id: string;
  date: string;
  weightKg: number | null;
  workoutDone: boolean;
  workoutType: string | null;
  notes: string | null;
}

type DexaScan = { id: string; scanDate: string; facility: string | null; scannerModel: string | null; notes: string | null } & Record<string, any>;

interface DietMeal {
  id: string;
  time: string;
  title: string;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  items: string[];
  supplements: string[];
  notes: string | null;
  skipOnRestDays: boolean;
}

interface DietPlan {
  name: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiber: string | null;
  water: string | null;
  restDayNote: string | null;
  meals: DietMeal[];
}

type Panel = "weight" | "dexa" | "workout" | null;

// Dates are stored as UTC midnight, so format them in UTC to avoid a one-day shift.
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const weekday = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const fieldClass = "rounded-card border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const WHOLE_KG = Array.from({ length: 221 }, (_, i) => 30 + i); // 30 - 250 kg

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true as const, data } : { ok: false as const, error: (data.error as string) ?? "Something went wrong" };
}

export default function FitnessPage() {
  const [entries, setEntries] = useState<FitnessEntry[]>([]);
  const [scans, setScans] = useState<DexaScan[]>([]);
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState("");
  const [today, setToday] = useState("");
  const [openScan, setOpenScan] = useState<string | null>(null);

  async function load() {
    const [e, s, d] = await Promise.all([fetch("/api/fitness"), fetch("/api/fitness/dexa"), fetch("/api/fitness/diet")]);
    if (e.ok) setEntries(await e.json());
    if (s.ok) setScans(await s.json());
    if (d.ok) setPlan(await d.json());
    setLoading(false);
  }

  useEffect(() => {
    setToday(localToday());
    load();
  }, []);

  const togglePanel = (next: Exclude<Panel, null>) => { setError(""); setPanel((current) => (current === next ? null : next)); };

  async function submit(url: string, body: unknown) {
    setError("");
    const result = await send(url, "POST", body);
    if (!result.ok) { setError(result.error); return; }
    setPanel(null);
    load();
  }

  async function remove(url: string) {
    setError("");
    const result = await send(url, "DELETE");
    if (!result.ok) { setError(result.error); return; }
    load();
  }

  const weights = entries.filter((entry) => entry.weightKg !== null);
  const workouts = entries.filter((entry) => entry.workoutDone);
  const chartData = [...weights].reverse().map((entry) => ({ date: new Date(entry.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), weight: entry.weightKg }));
  const weekAgo = today ? new Date(Date.parse(today) - 6 * 86_400_000).toISOString().slice(0, 10) : "";
  const workoutsThisWeek = workouts.filter((entry) => entry.date.slice(0, 10) >= weekAgo).length;
  const latestScan = scans[0];

  return (
    <motion.div {...pageEnter} className="flex flex-col gap-6 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconChip icon={Dumbbell} tint="mint" size={20} />
          <div>
            <h1 className="text-3xl font-bold">Fitness</h1>
            <p className="text-sm text-gray-500">Weight, DEXA scans, workouts and your diet plan.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PanelButton icon={Scale} label="Log weight" active={panel === "weight"} onClick={() => togglePanel("weight")} />
          <PanelButton icon={ScanLine} label="Add DEXA scan" active={panel === "dexa"} onClick={() => togglePanel("dexa")} />
          <PanelButton icon={Dumbbell} label="Add workout" active={panel === "workout"} onClick={() => togglePanel("workout")} />
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile tint="mint" icon={<IconChip icon={Activity} tint="mint" size={16} />} label="Workouts this week" value={workoutsThisWeek} sublabel="last 7 days" />
        <StatTile tint="yellow" icon={<IconChip icon={Scale} tint="yellow" size={16} />} label="Latest weight" value={weights[0]?.weightKg ? `${weights[0].weightKg} kg` : "--"} sublabel={weights[0] ? fmtDate(weights[0].date) : "not logged yet"} />
        <StatTile tint="lilac" icon={<IconChip icon={ScanLine} tint="lilac" size={16} />} label="Latest DEXA body fat" value={latestScan?.bodyFatPct != null ? `${latestScan.bodyFatPct}%` : "--"} sublabel={latestScan ? fmtDate(latestScan.scanDate) : "no scans yet"} />
      </div>

      <AnimatePresence initial={false}>
        {panel === "weight" && <WeightForm key="weight" today={today} latest={weights[0]?.weightKg ?? 70} onCancel={() => setPanel(null)} onSave={(body) => submit("/api/fitness", body)} />}
        {panel === "workout" && <WorkoutForm key="workout" today={today} onCancel={() => setPanel(null)} onSave={(body) => submit("/api/fitness", body)} />}
        {panel === "dexa" && <DexaForm key="dexa" today={today} onCancel={() => setPanel(null)} onSave={(body) => submit("/api/fitness/dexa", body)} />}
      </AnimatePresence>

      {chartData.length > 1 && (
        <Card tint="yellow">
          <h2 className="mb-4 text-sm font-semibold text-gray-500">Weight trend</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData}>
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} domain={["dataMin - 2", "dataMax + 2"]} />
              <Tooltip />
              <Line type="monotone" dataKey="weight" stroke="var(--accent-color)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card tint="yellow" padding="compact">
          <div className="border-b border-surface-muted px-4 py-3 text-sm font-semibold text-gray-500">Weight log</div>
          {loading ? <div className="p-4 text-sm text-gray-500">Loading…</div> : weights.length === 0 ? (
            <div className="p-4 text-sm text-gray-500">No weight logged yet. Use Log weight above.</div>
          ) : (
            <motion.ul variants={listContainer} initial="initial" animate="animate" className="max-h-80 overflow-y-auto text-sm">
              {weights.map((entry) => (
                <motion.li key={entry.id} variants={listItem} className="flex items-center justify-between border-t border-surface-muted px-4 py-2">
                  <span>{fmtDate(entry.date)}</span>
                  <span className="flex items-center gap-3"><span className="font-medium">{entry.weightKg} kg</span><DeleteButton label={`Delete weight for ${fmtDate(entry.date)}`} onClick={() => remove(`/api/fitness?id=${entry.id}&part=weight`)} /></span>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </Card>

        <Card tint="mint" padding="compact">
          <div className="border-b border-surface-muted px-4 py-3 text-sm font-semibold text-gray-500">Workouts</div>
          {loading ? <div className="p-4 text-sm text-gray-500">Loading…</div> : workouts.length === 0 ? (
            <div className="p-4 text-sm text-gray-500">No workouts logged yet. Use Add workout above.</div>
          ) : (
            <motion.ul variants={listContainer} initial="initial" animate="animate" className="max-h-80 overflow-y-auto text-sm">
              {workouts.map((entry) => (
                <motion.li key={entry.id} variants={listItem} className="flex items-start justify-between gap-3 border-t border-surface-muted px-4 py-2">
                  <span>
                    <span className="font-medium">{entry.workoutType}</span>
                    <span className="text-gray-500"> · {weekday(entry.date)}, {fmtDate(entry.date)}</span>
                    {entry.notes && <span className="mt-0.5 block whitespace-pre-line text-gray-500">{entry.notes}</span>}
                  </span>
                  <DeleteButton label={`Delete workout for ${fmtDate(entry.date)}`} onClick={() => remove(`/api/fitness?id=${entry.id}&part=workout`)} />
                </motion.li>
              ))}
            </motion.ul>
          )}
        </Card>
      </div>

      <Card tint="lilac" padding="compact">
        <div className="border-b border-surface-muted px-4 py-3 text-sm font-semibold text-gray-500">DEXA scans</div>
        {loading ? <div className="p-4 text-sm text-gray-500">Loading…</div> : scans.length === 0 ? (
          <div className="p-4 text-sm text-gray-500">No scans yet. Use Add DEXA scan above.</div>
        ) : (
          <ul className="text-sm">
            {scans.map((scan) => {
              const filled = DEXA_NUMBER_FIELDS.filter((field) => scan[field.key] !== null && scan[field.key] !== undefined);
              const open = openScan === scan.id;
              return (
                <li key={scan.id} className="border-t border-surface-muted px-4 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <button type="button" onClick={() => setOpenScan(open ? null : scan.id)} aria-expanded={open} className="flex flex-1 items-center gap-2 py-1 text-left">
                      <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                      <span className="font-medium">{fmtDate(scan.scanDate)}</span>
                      <span className="text-gray-500">
                        {scan.bodyFatPct != null && `${scan.bodyFatPct}% body fat`}
                        {scan.leanMassKg != null && ` · ${scan.leanMassKg} kg lean`}
                        {scan.facility && ` · ${scan.facility}`}
                      </span>
                    </button>
                    <DeleteButton label={`Delete scan from ${fmtDate(scan.scanDate)}`} onClick={() => remove(`/api/fitness/dexa?id=${scan.id}`)} />
                  </div>
                  {open && (
                    <div className="pb-2 pl-6 pt-1">
                      <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                        {filled.map((field) => (
                          <div key={field.key} className="flex justify-between gap-3 border-b border-surface-muted py-1">
                            <dt className="text-gray-500">{field.label}</dt>
                            <dd className="font-medium">{scan[field.key]} {field.unit}</dd>
                          </div>
                        ))}
                      </dl>
                      {filled.length === 0 && <p className="text-gray-500">No values entered for this scan.</p>}
                      {scan.scannerModel && <p className="mt-2 text-gray-500">Scanner: {scan.scannerModel}</p>}
                      {scan.notes && <p className="mt-1 whitespace-pre-line text-gray-500">{scan.notes}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <DietSection plan={plan} loading={loading} />
    </motion.div>
  );
}

function PanelButton({ icon: Icon, label, active, onClick }: { icon: typeof Scale; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      className={`flex items-center gap-2 rounded-card px-4 py-2 text-sm font-medium hover:opacity-90 ${active ? "bg-surface-muted text-accent" : "bg-accent text-white"}`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-card text-gray-500 hover:bg-surface-muted hover:text-red-700">
      <Trash2 size={16} />
    </button>
  );
}

function FormShell({ onSubmit, onCancel, submitLabel, children }: { onSubmit: (form: FormData) => void; onCancel: () => void; submitLabel: string; children: React.ReactNode }) {
  return (
    <motion.form {...formSlide} action={onSubmit} className="overflow-hidden rounded-card border border-surface-muted bg-surface">
      <div className="grid grid-cols-2 gap-4 p-6 md:grid-cols-4">{children}</div>
      <div className="flex justify-end gap-2 px-6 pb-6">
        <button type="button" onClick={onCancel} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button>
        <button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90">{submitLabel}</button>
      </div>
    </motion.form>
  );
}

function Labeled({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${wide ? "col-span-full" : ""}`}>
      <span className="text-gray-500">{label}</span>
      {children}
    </label>
  );
}

function WeightForm({ today, latest, onCancel, onSave }: { today: string; latest: number; onCancel: () => void; onSave: (body: unknown) => void }) {
  const whole = Math.floor(latest);
  const tenth = Math.round((latest - whole) * 10);
  return (
    <FormShell onCancel={onCancel} submitLabel="Save weight" onSubmit={(form) => onSave({ date: form.get("date"), weightKg: Number(form.get("whole")) + Number(form.get("tenth")) / 10 })}>
      <Labeled label="Date"><input name="date" type="date" required defaultValue={today} key={today} className={fieldClass} /></Labeled>
      <Labeled label="Select weight in kgs">
        <select name="whole" defaultValue={whole} className={fieldClass}>{WHOLE_KG.map((kg) => <option key={kg} value={kg}>{kg} kg</option>)}</select>
      </Labeled>
      <Labeled label="Decimal">
        <select name="tenth" defaultValue={tenth} className={fieldClass}>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i}>.{i}</option>)}</select>
      </Labeled>
    </FormShell>
  );
}

function WorkoutForm({ today, onCancel, onSave }: { today: string; onCancel: () => void; onSave: (body: unknown) => void }) {
  const [date, setDate] = useState(today);
  useEffect(() => setDate(today), [today]);
  return (
    <FormShell onCancel={onCancel} submitLabel="Save workout" onSubmit={(form) => onSave({ date: form.get("date"), workoutType: form.get("workoutType"), notes: form.get("notes") })}>
      <Labeled label="Date"><input name="date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} /></Labeled>
      <Labeled label="Day"><span className="px-1 py-2 font-medium">{date ? weekday(date) : "--"}</span></Labeled>
      <Labeled label="Workout">
        <select name="workoutType" defaultValue="Push" className={fieldClass}>{WORKOUT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select>
      </Labeled>
      <Labeled label="Exercises and notes" wide>
        <textarea name="notes" rows={3} placeholder="Bench press 4x8, incline dumbbell press 3x10…" className={fieldClass} />
      </Labeled>
    </FormShell>
  );
}

function DexaForm({ today, onCancel, onSave }: { today: string; onCancel: () => void; onSave: (body: unknown) => void }) {
  const groups = Array.from(new Set(DEXA_NUMBER_FIELDS.map((field) => field.group)));
  return (
    <FormShell
      onCancel={onCancel}
      submitLabel="Save scan"
      onSubmit={(form) => {
        const body: Record<string, unknown> = { scanDate: form.get("scanDate"), facility: form.get("facility"), scannerModel: form.get("scannerModel"), notes: form.get("notes") };
        for (const field of DEXA_NUMBER_FIELDS) body[field.key] = form.get(field.key) || null;
        onSave(body);
      }}
    >
      <Labeled label="Scan date"><input name="scanDate" type="date" required defaultValue={today} key={today} className={fieldClass} /></Labeled>
      <Labeled label="Facility"><input name="facility" className={fieldClass} /></Labeled>
      <Labeled label="Scanner model"><input name="scannerModel" className={fieldClass} /></Labeled>
      {groups.map((group) => (
        <fieldset key={group} className="col-span-full grid grid-cols-2 gap-4 md:grid-cols-4">
          <legend className="col-span-full mb-1 text-xs font-semibold uppercase tracking-wide text-accent">{group}</legend>
          {DEXA_NUMBER_FIELDS.filter((field) => field.group === group).map((field) => (
            <Labeled key={field.key} label={field.unit ? `${field.label} (${field.unit})` : field.label}>
              <input name={field.key} type="number" step="any" inputMode="decimal" className={fieldClass} />
            </Labeled>
          ))}
        </fieldset>
      ))}
      <Labeled label="Notes" wide><textarea name="notes" rows={2} className={fieldClass} /></Labeled>
    </FormShell>
  );
}

function DietSection({ plan, loading }: { plan: DietPlan | null; loading: boolean }) {
  return (
    <Card tint="peach" padding="compact">
      <div className="border-b border-surface-muted px-4 py-3 text-sm font-semibold text-gray-500">Diet plan</div>
      {loading ? <div className="p-4 text-sm text-gray-500">Loading…</div> : !plan ? (
        <div className="p-4 text-sm text-gray-500">No diet plan saved yet.</div>
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
            {[["Calories", `~${plan.kcal.toLocaleString("en-US")} kcal`], ["Protein", `${plan.proteinG} g`], ["Carbs", `${plan.carbsG} g`], ["Fat", `${plan.fatG} g`], ["Fiber", plan.fiber], ["Water", plan.water]].map(([label, value]) => (
              <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold">{value ?? "--"}</dd></div>
            ))}
          </dl>
          <ol className="flex flex-col gap-3">
            {plan.meals.map((meal) => (
              <li key={meal.id} className="rounded-card border border-surface-muted p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p><span className="font-semibold">{meal.time}</span> · {meal.title}{meal.kcal != null && <span className="text-gray-500"> · ~{meal.kcal} kcal</span>}</p>
                  {meal.skipOnRestDays && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Skip on rest days</span>}
                </div>
                {meal.items.length > 0 && <ul className="mt-1 list-disc pl-5">{meal.items.map((item) => <li key={item}>{item}</li>)}</ul>}
                {meal.supplements.length > 0 && <p className="mt-1 text-accent"><span className="font-medium">Supplements:</span> {meal.supplements.join(" · ")}</p>}
                {meal.proteinG != null && <p className="mt-1 text-gray-500">Macros: {meal.proteinG} g protein, {meal.carbsG} g carbs, {meal.fatG} g fat</p>}
                {meal.notes && <p className="mt-1 text-gray-500">{meal.notes}</p>}
              </li>
            ))}
          </ol>
          {plan.restDayNote && <p className="text-sm text-gray-500">{plan.restDayNote}</p>}
        </div>
      )}
    </Card>
  );
}
