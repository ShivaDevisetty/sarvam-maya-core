"use client";

import { Droplet, Heart, NotebookPen, Plus, Scale, ScanLine, TriangleAlert, Utensils } from "@/components/icons/lucide";
import { dateLocale, percent } from "@/lib/displayState";
import { phaseProgress, type Phase } from "@/lib/fitnessLog";
import { targetPace, type Band } from "@/lib/fitnessTrend";
import { BIOMARKER_RANGES, getBiomarkerBadgeTokens } from "./BiomarkerRanges";

// Fitness › Home in Cashflow's shape: a round tinted picture per kind of record, the latest measurements as a row of
// cards (Cashflow's accounts), the weight target as a budget card with a Today mark, the running diet as a goal card,
// and the latest blood test's markers.
export type Kind = "weight" | "heart" | "scan" | "blood" | "diet" | "note" | "off";
const KINDS: Record<Kind, { tint: string; Icon: typeof Scale }> = {
  weight: { tint: "bg-tint-peach text-fg", Icon: Scale },
  heart: { tint: "bg-tint-pink text-fg", Icon: Heart },
  scan: { tint: "bg-tint-lilac text-fg", Icon: ScanLine },
  blood: { tint: "bg-tint-pink text-expense", Icon: Droplet },
  diet: { tint: "bg-tint-mint text-fg", Icon: Utensils },
  note: { tint: "bg-tint-yellow text-fg", Icon: NotebookPen },
  off: { tint: "bg-tint-yellow text-expense", Icon: TriangleAlert },
};

export function KindChip({ kind, size = 40 }: { kind: Kind; size?: number }) {
  const { tint, Icon } = KINDS[kind];
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full ${tint}`} style={{ width: size, height: size }}><Icon size={Math.round(size * 0.45)} /></span>;
}

export const kg = (n: number) => `${Number(n.toFixed(1))}`;
export const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", timeZone: "UTC" });

// A change with its arrow. wantDown: true while above the target (down is good, in the income colour), false below it,
// null inside it or with no target (no colour: neither way is better).
export function Change({ value, unit, wantDown }: { value: number; unit: string; wantDown: boolean | null }) {
  if (Math.abs(value) < 0.05) return <span>no change</span>;
  const tone = wantDown === null ? "text-fg" : value < 0 === wantDown ? "text-income" : "text-expense";
  return <span className={tone}>{value < 0 ? "▼" : "▲"} {kg(Math.abs(value))} {unit}</span>;
}

export function MetricCard({ title, value, unit, note, kind, onOpen }: { title: string; value: string; unit: string; note: React.ReactNode; kind: Kind; onOpen: () => void }) {
  return (
    <li className="shrink-0">
      <button type="button" onClick={onOpen} className="flex h-full w-[15rem] min-w-[164px] max-w-[15rem] flex-col items-start gap-0.5 rounded-card bg-surface px-4 py-3 text-start shadow-card">
        <span className="flex w-full items-center justify-between gap-2"><strong className="truncate text-[15px]" title={title}>{title}</strong><KindChip kind={kind} size={30} /></span>
        <span className="text-[22px] font-extrabold tabular-nums">{value}<small className="ms-1 text-xs font-semibold text-muted">{unit}</small></span>
        <span className="text-xs text-muted">{note}</span>
      </button>
    </li>
  );
}

// Laptops only: phones have the + button for this.
export function AddCard({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <li className="shrink-0 max-md:hidden">
      <button type="button" onClick={onClick} className="flex h-full min-h-[96px] min-w-[110px] flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line px-4 py-3 text-[13px] font-bold text-muted hover:text-fg">
        <Plus size={18} /> {label}
      </button>
    </li>
  );
}

// The weight target as Cashflow's budget card. With a running diet that has an end day, the bar runs over the diet's
// days with a Today mark and the line under it gives the weekly pace; without one, it gives the trend's arrival day.
export function TargetCard({ band, start, now, today, diet, reach, onEdit }: {
  band: Band; start: number; now: number; today: string; diet: Phase | null; reach: string | null; onEdit: () => void;
}) {
  const until = diet?.endDate ?? null;
  const p = targetPace(start, now, band, today, until);
  const pct = Math.round(p.pct * 100);
  const time = diet && diet.endDate ? phaseProgress(diet, today).pct ?? null : null;
  const verb = p.position === "above" ? "Lose" : "Gain";
  const range = band.low === band.high ? `${band.low}` : `${band.low}–${band.high}`; // an older goal can be one value
  const daysLeft = p.weeks !== null ? Math.round(p.weeks * 7) : 0;
  return (
    <article className="overflow-hidden rounded-card bg-surface shadow-card">
      <div className="flex items-start justify-between gap-3 bg-tint-peach px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold">Weight target</h3>
          <p className="text-sm tabular-nums">
            {p.position === "within"
              ? <>Inside your target of {range} kg</>
              : <><strong className="text-base">{kg(p.gap)} kg</strong> to go, from {kg(start)} to {range} kg</>}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={onEdit} className="hit rounded-full px-2.5 py-1 text-xs font-bold hover:bg-surface">Edit</button>
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-extrabold tabular-nums">{percent(p.pct)}</span>
        </span>
      </div>
      <div className={`px-5 pb-4 ${time !== null ? "pt-7" : "pt-4"}`}>
        <div className="flex items-center gap-3 text-xs text-muted">
          {diet && time !== null && <span className="shrink-0">{shortDay(diet.startDate)}</span>}
          <div className="relative h-6 flex-1 rounded-full bg-surface-strong" role="progressbar" aria-label={`Weight target: ${percent(p.pct)} of the way`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="absolute inset-y-0 start-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
            {time !== null && (
              <span aria-hidden className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-fg" style={{ insetInlineStart: `${time * 100}%` }}>
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-fg px-1.5 py-0.5 text-[10px] font-bold text-surface">Today</span>
              </span>
            )}
          </div>
          {diet?.endDate && time !== null && <span className="shrink-0">{shortDay(diet.endDate)}</span>}
        </div>
        <p className="mt-3 text-center text-xs text-muted tabular-nums">
          {p.position === "within" ? "Keep it here."
            : p.perWeek !== null && daysLeft > 0 && daysLeft < 7 ? <>{verb} <strong className="text-fg">{kg(p.gap)} kg in {daysLeft} day{daysLeft === 1 ? "" : "s"}</strong> to reach {p.edge} kg by {shortDay(until!)}</>
            : p.perWeek !== null && p.weeks !== null ? <>{verb} <strong className="text-fg">{kg(p.perWeek)} kg a week</strong> for {Math.round(p.weeks)} more week{Math.round(p.weeks) === 1 ? "" : "s"} to reach {p.edge} kg by {shortDay(until!)}</>
            : reach ? <>On this trend you reach {p.edge} kg around <strong className="text-fg">{shortDay(reach)}</strong></>
            : "Log a few more weigh-ins to see when you'll get there."}
        </p>
      </div>
    </article>
  );
}

export function DietCard({ diet, today, change, wantDown, files, onOpen }: { diet: Phase; today: string; change: number | null; wantDown: boolean | null; files: number; onOpen: () => void }) {
  const p = phaseProgress(diet, today);
  const pct = p.pct === null ? null : Math.round(p.pct * 100);
  return (
    <button type="button" onClick={onOpen} className="flex flex-col gap-2.5 rounded-card bg-surface p-5 text-start shadow-card">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <strong className="block truncate text-lg font-extrabold">{diet.kcalPerDay.toLocaleString(dateLocale())} kcal a day</strong>
          <span className="block truncate text-xs text-muted" title={diet.notes ?? undefined}>{[diet.notes, diet.endDate ? `${shortDay(diet.startDate)} to ${shortDay(diet.endDate)}` : `Since ${shortDay(diet.startDate)}`, files ? `${files} file${files === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}</span>
        </span>
        <KindChip kind="diet" size={44} />
      </span>
      <span className="text-sm tabular-nums">
        <strong className="text-lg">Day {p.day}</strong>{" "}
        <span className="text-muted">{p.total ? `/ ${p.total} days` : "· no end day"}{change !== null && <> · <Change value={change} unit="kg" wantDown={wantDown} /> so far</>}</span>
      </span>
      {pct !== null && (
        <span className="relative h-5 overflow-hidden rounded-full bg-surface-strong" role="progressbar" aria-label={`Diet: ${percent(p.pct!)} through`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span className="absolute inset-y-0 start-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
          <span className="absolute inset-0 text-center text-xs font-extrabold leading-5 tabular-nums">{percent(p.pct!)}</span>
        </span>
      )}
    </button>
  );
}

// The latest blood test that has markers typed in: each one against its range.
export function MarkersCard({ title, day, markers, onUpload }: { title: string; day: string; markers: Record<string, number>; onUpload: () => void }) {
  const rows = Object.entries(markers).flatMap(([key, value]) => {
    const def = BIOMARKER_RANGES[key];
    return def ? [{ key, def, value, result: def.evaluate(value) }] : [];
  });
  const inRange = rows.filter((r) => r.result.status === "optimal").length;
  return (
    <section aria-labelledby="markers-title" className="flex flex-col gap-1 rounded-card bg-surface p-5 shadow-card">
      <div className="mb-1 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="markers-title" className="text-lg font-extrabold">Blood markers</h3>
          <p className="truncate text-xs text-muted" title={title}>{shortDay(day)} · {title} · {inRange} of {rows.length} in range</p>
        </div>
        <button type="button" onClick={onUpload} className="hit shrink-0 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-bold text-fg hover:bg-container hover:text-on-container">Upload</button>
      </div>
      <ul>
        {rows.map(({ key, def, value, result }) => {
          const tok = getBiomarkerBadgeTokens(result.status);
          return (
            <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-line py-2 text-[13px] first:border-t-0" title={result.note}>
              <span className="truncate font-semibold">{def.name}</span>
              <span className="font-bold tabular-nums">{value} <span className="font-medium text-muted">{def.unit}</span></span>
              <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${tok.badgeClass}`}><span aria-hidden className={`h-1.5 w-1.5 rounded-full ${tok.dotClass}`} />{result.badgeLabel}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// A card's empty state: what will show here and the button that starts it.
export function EmptyCard({ text, action, onClick }: { text: string; action: string; onClick: () => void }) {
  return (
    <div className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">
      {text} <button type="button" onClick={onClick} className="font-bold text-accent">{action}</button>
    </div>
  );
}
