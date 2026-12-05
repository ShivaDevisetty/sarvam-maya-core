"use client";

import { useState } from "react";
import { CalendarDays, Check, Globe, Plus } from "@/components/icons/lucide";
import { COUNTRY_NAME, dateKey, timeLabel, tint } from "@/lib/calendar";
import { SOURCE_LABEL } from "@/lib/calendarLayers";
import { formatMoney } from "@/lib/bankingSections";
import { dateLocale } from "@/lib/displayState";
import { iconOf } from "./LayerChip";
import { taskTime } from "./TaskChip";
import type { CalendarTask } from "@/lib/calendarTasks";
import { plural, type DayItem } from "@/lib/calendarDay";

// The picked day's items (ADR 0022): events, To-Do tasks (tick them off here), the other modules' dates and holidays,
// with what needs attention marked. List shows the same rows, day by day.
const SHOWN = 6; // rows before "N more"
const ink = (color: string) => `color-mix(in oklab, ${color} 75%, var(--text))`; // an icon on its tint, readable in both themes

function subtitle(item: DayItem): string {
  if (item.event) {
    const e = item.event;
    const time = e.allDay ? "All day" : `${timeLabel(new Date(e.startsAt))}${e.endsAt ? ` to ${timeLabel(new Date(e.endsAt))}` : ""}`;
    return [time, e.location].filter(Boolean).join(" · ");
  }
  if (item.holiday) return `${COUNTRY_NAME[item.holiday.country]} · ${item.holiday.kind === "public" ? "Public holiday" : "Observance"}`;
  if (item.layer) return [item.layer.amount !== undefined ? formatMoney(item.layer.amount, item.layer.currency) : null, item.layer.note, SOURCE_LABEL[item.layer.source]].filter(Boolean).join(" · ");
  const t = item.task!;
  return [taskTime(t), `To-Do · ${t.list}`].filter(Boolean).join(" · ");
}

export function DayRow({ item, onOpen, onToggleTask }: { item: DayItem; onOpen: (item: DayItem) => void; onToggleTask: (task: CalendarTask) => void }) {
  const done = item.task?.completed ?? false;
  const Icon = item.layer ? iconOf(item.layer) : item.holiday ? Globe : CalendarDays;
  const tag = item.attention === "overdue" ? "Overdue" : item.attention === "due" ? "Due today" : item.label;
  return (
    <li className="flex min-w-0 items-center gap-3 border-t border-line py-2.5 first:border-t-0">
      {item.task ? (
        <button type="button" role="checkbox" aria-checked={done} aria-label={`${done ? "Mark not done" : "Mark done"}: ${item.title}`} onClick={() => onToggleTask(item.task!)}
          className="hit grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: tint(item.color, 14) }}>
          <span className="grid h-5 w-5 place-items-center rounded-full border-2" style={{ borderColor: item.color, background: done ? item.color : undefined }}>{done && <Check size={12} className="text-surface" aria-hidden />}</span>
        </button>
      ) : (
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: tint(item.color, 18) }}><Icon size={19} style={{ color: ink(item.color) }} /></span>
      )}
      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-start">
        <span className={`block truncate text-sm font-bold ${done ? "text-muted line-through" : ""}`} title={item.title}>{item.title}</span>
        <span className="block truncate text-xs text-muted">{subtitle(item)}</span>
      </button>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${item.attention ? "bg-tint-pink text-expense" : "bg-surface-muted text-fg"}`}>{tag}</span>
    </li>
  );
}

export function DayPanel({ day, items, today, onOpen, onToggleTask, onAdd }: {
  day: Date; items: DayItem[]; today: string; onOpen: (item: DayItem) => void; onToggleTask: (task: CalendarTask) => void; onAdd: (day: Date) => void;
}) {
  const [all, setAll] = useState(false);
  const key = dateKey(day);
  const attention = items.filter((i) => i.attention).length;
  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <section aria-labelledby="day-panel-title" className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-center gap-2">
        <h2 id="day-panel-title" className="text-xl font-bold">{day.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" })}</h2>
        {items.length > 0 && <span className="rounded-full bg-container px-2 py-0.5 text-xs font-bold tabular-nums text-on-container">{items.length}</span>}
        <button type="button" onClick={() => onAdd(day)} aria-label={`Add an event on ${day.toLocaleDateString(dateLocale(), { day: "numeric", month: "long" })}`}
          className="hit ms-auto grid h-9 w-9 place-items-center rounded-full bg-surface-muted text-fg hover:bg-container hover:text-on-container"><Plus size={18} /></button>
      </div>
      <p className="mb-2 mt-1 text-sm text-muted">
        {items.length ? `${plural(items.length, "date")}${attention ? `, ${attention} ${attention === 1 ? "needs" : "need"} attention` : ""}${key === today ? " · today" : ""}` : key === today ? "Today" : day.toLocaleDateString(dateLocale(), { weekday: "long" })}
      </p>
      {items.length === 0 ? (
        <p className="py-3 text-sm text-muted">Nothing on this day. <button type="button" onClick={() => onAdd(day)} className="font-bold text-accent">Add an event</button></p>
      ) : (
        <>
          <ul>{shown.map((item) => <DayRow key={item.id} item={item} onOpen={onOpen} onToggleTask={onToggleTask} />)}</ul>
          {items.length > SHOWN && (
            <button type="button" onClick={() => setAll(!all)} className="mt-1 py-2 text-sm font-semibold text-muted hover:text-fg">
              {all ? "Show fewer" : `${items.length - SHOWN} more on ${day.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} ›`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

// List: the next weeks from the picked day, one heading per day that has something.
export function ListView({ days, itemsOf, today, onOpen, onToggleTask }: {
  days: Date[]; itemsOf: (key: string) => DayItem[]; today: string; onOpen: (item: DayItem) => void; onToggleTask: (task: CalendarTask) => void;
}) {
  const groups = days.map((d) => ({ day: d, key: dateKey(d), items: itemsOf(dateKey(d)) })).filter((g) => g.items.length);
  if (!groups.length) return <p className="px-1 py-6 text-sm text-muted">Nothing in these four weeks.</p>;
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.day.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })}>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold">{g.day.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" })}</h3>
            {g.key === today && <span className="rounded-full bg-fg px-2 py-0.5 text-[11px] font-bold text-surface">Today</span>}
            <span className="text-xs font-medium text-muted">{plural(g.items.length, "date")}</span>
          </div>
          <ul>{g.items.map((item) => <DayRow key={item.id} item={item} onOpen={onOpen} onToggleTask={onToggleTask} />)}</ul>
        </section>
      ))}
    </div>
  );
}
