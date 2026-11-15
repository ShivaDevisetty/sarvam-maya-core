"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Repeat } from "@/components/icons/lucide";
import { COUNTRY_NAME, EVENT_COLORS, HOLIDAY_COLORS, coversDay, dateKey, layoutDay, minutesOn, timeLabel, tint, type CalendarEvent, type Holiday } from "@/lib/calendar";
import { dateLocale, hour12 } from "@/lib/displayState";
import { taskSpan, type CalendarTask } from "@/lib/calendarTasks";
import { TaskBlock, TaskChip } from "./TaskChip";
import { LayerChip } from "./LayerChip";
import { type LayerItem } from "@/lib/calendarLayers";

const HOUR = 48; // px per hour
const LINE = "color-mix(in oklab, var(--text) 11%, transparent)";
const HALF = "color-mix(in oklab, var(--text) 5%, transparent)";

// Outlook-style day / week grid: day headers, an all-day row (holidays, all-day events, the other modules' layers,
// tasks without a time), then 24 hour rows with
// timed events placed by start and end, and To-Do tasks with a time at that time (tasks without one go in the all-day
// row). Overlapping items share the column. Click an empty slot to add an event.
type Slot = { kind: "event"; event: CalendarEvent } | { kind: "task"; task: CalendarTask };
export function TimeGrid({ days, events, holidays, tasks, taskColor, extras, onEvent, onHoliday, onTask, onExtra, onCreate, onDay }: {
  days: Date[]; events: CalendarEvent[]; holidays: Holiday[]; tasks: Map<string, CalendarTask[]>; taskColor: (task: CalendarTask) => string; extras: Map<string, LayerItem[]>;
  onEvent: (event: CalendarEvent) => void; onHoliday: (holiday: Holiday) => void; onTask: (task: CalendarTask) => void; onExtra: (item: LayerItem) => void; onCreate: (start: Date) => void; onDay: (day: Date) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: HOUR * 7.5 }); }, []); // open at the working day, like Outlook
  const cols = { gridTemplateColumns: `3.75rem repeat(${days.length}, minmax(0, 1fr))` };
  const todayKey = dateKey(now);

  function create(event: MouseEvent<HTMLDivElement>, day: Date) {
    const minutes = Math.floor(((event.clientY - event.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30;
    const start = new Date(day);
    start.setHours(0, minutes, 0, 0);
    onCreate(start);
  }

  return (
    <div ref={scroller} className="relative h-full overflow-auto">
      <div className="sticky top-0 z-20 border-b border-surface-muted bg-surface">
        <div className="grid" style={cols}>
          <div />
          {days.map((day) => {
            const today = dateKey(day) === todayKey;
            return (
              <button key={dateKey(day)} type="button" onClick={() => onDay(day)} title="Open this day"
                className={`border-l border-t-[3px] border-l-surface-muted px-2 pb-1.5 pt-1 text-left transition hover:bg-surface-muted/60 ${today ? "border-t-accent" : "border-t-transparent"}`}>
                <span className={`block text-xs ${today ? "font-bold text-accent" : "text-gray-500"}`}>{day.toLocaleDateString(dateLocale(), { weekday: days.length > 5 ? "short" : "long" })}</span>
                <span className={`block text-xl leading-tight ${today ? "font-bold text-accent" : "font-light text-fg"}`}>{day.getDate()}</span>
              </button>
            );
          })}
        </div>
        <div className="grid" style={cols}>
          <span className="self-center pr-2 text-right text-[10px] text-gray-400">All day</span>
          {days.map((day) => {
            const key = dateKey(day);
            return (
              <div key={key} className="min-h-7 space-y-0.5 border-l border-surface-muted p-0.5" style={key === todayKey ? { background: tint("var(--accent)", 6) } : undefined}>
                {holidays.filter((h) => h.date === key).map((h) => <HolidayChip key={h.country + h.name} holiday={h} onClick={() => onHoliday(h)} />)}
                {events.filter((e) => e.allDay && coversDay(e, key)).map((e) => {
                  const color = EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender;
                  return <button key={e.id + e.startsAt} type="button" onClick={() => onEvent(e)} style={{ background: tint(color, 26), borderLeft: `3px solid ${color}` }}
                    className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-fg">{e.title}</button>;
                })}
                {(extras.get(key) ?? []).map((item) => <LayerChip key={item.id} item={item} onClick={onExtra} />)}
                {(tasks.get(key) ?? []).filter((t) => !taskSpan(t)).map((t) => <TaskChip key={t.id} task={t} color={taskColor(t)} onClick={onTask} />)}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid" style={cols}>
        <div className="relative" style={{ height: HOUR * 24 }}>
          {Array.from({ length: 23 }, (_, i) => (
            <span key={i} className="absolute right-2 -translate-y-1/2 text-[10px] font-medium uppercase text-gray-400" style={{ top: HOUR * (i + 1) }}>
              {new Date(2000, 0, 1, i + 1).toLocaleTimeString(dateLocale(), { hour12: hour12(),  hour: "numeric" })}
            </span>
          ))}
        </div>
        {days.map((day) => {
          const key = dateKey(day);
          const placed = layoutDay<Slot>([
            ...events.filter((e) => !e.allDay).flatMap((e) => {
              const span = minutesOn(e, day);
              return span ? [{ item: { kind: "event" as const, event: e }, start: span[0], end: Math.max(span[1], span[0] + 30) }] : [];
            }),
            ...(tasks.get(key) ?? []).flatMap((t) => { const span = taskSpan(t); return span ? [{ item: { kind: "task" as const, task: t }, start: span[0], end: span[1] }] : []; }),
          ]);
          const nowMinutes = now.getHours() * 60 + now.getMinutes();
          return (
            <div key={key} onClick={(event) => create(event, day)} className="relative cursor-cell border-l border-surface-muted"
              style={{ height: HOUR * 24, backgroundImage: `linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(${HALF} 1px, transparent 1px)`, backgroundSize: `100% ${HOUR}px, 100% ${HOUR / 2}px`, backgroundColor: key === todayKey ? tint("var(--accent)", 6) : undefined }}>
              {placed.map(({ item, start, end, col, cols: n }) => {
                const box = { top: (start / 60) * HOUR + 1, height: ((end - start) / 60) * HOUR - 2, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)` };
                if (item.kind === "task") return <TaskBlock key={`task-${item.task.id}`} task={item.task} color={taskColor(item.task)} onClick={onTask} style={box} />;
                const e = item.event;
                const color = EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender;
                const height = ((end - start) / 60) * HOUR - 2;
                return (
                  <button key={e.id + e.startsAt} type="button" onClick={(click) => { click.stopPropagation(); onEvent(e); }}
                    title={`${e.title}\n${timeLabel(new Date(e.startsAt))}${e.endsAt ? ` – ${timeLabel(new Date(e.endsAt))}` : ""}${e.location ? `\n${e.location}` : ""}`}
                    className="absolute overflow-hidden rounded-md px-1.5 py-1 text-left text-[11px] leading-tight text-fg shadow-sm transition hover:z-10 hover:brightness-95"
                    style={{ top: (start / 60) * HOUR + 1, height, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)`, background: tint(color, 24), borderLeft: `3px solid ${color}` }}>
                    <span className="block truncate font-semibold">{e.title}</span>
                    {height > 30 && <span className="block truncate opacity-75">{e.location || `${timeLabel(new Date(e.startsAt))}${e.endsAt ? ` – ${timeLabel(new Date(e.endsAt))}` : ""}`}</span>}
                    {e.repeatRule !== "none" && height > 30 && <Repeat size={11} className="absolute bottom-1 right-1 opacity-60" aria-label="Repeats" />}
                  </button>
                );
              })}
              {key === todayKey && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger" style={{ top: (nowMinutes / 60) * HOUR }}>
                  <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-danger" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HolidayChip({ holiday, onClick }: { holiday: Holiday; onClick: () => void }) {
  const color = HOLIDAY_COLORS[holiday.country];
  return (
    <button type="button" onClick={(click) => { click.stopPropagation(); onClick(); }} title={`${holiday.name} (${COUNTRY_NAME[holiday.country]}${holiday.kind === "observance" ? ", observance" : ""})`}
      style={{ background: tint(color, holiday.kind === "public" ? 24 : 10), borderLeft: `3px solid ${color}` }}
      className={`flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-left text-[11px] text-fg ${holiday.kind === "public" ? "font-semibold" : ""}`}>
      <span className="min-w-0 flex-1 truncate">{holiday.name}</span>
      <span className="shrink-0 text-[9px] font-bold opacity-60">{holiday.country}</span>
    </button>
  );
}
