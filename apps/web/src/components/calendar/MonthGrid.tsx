"use client";

import { useState } from "react";
import { EVENT_COLORS, HOLIDAY_COLORS, coversDay, dateKey, timeLabel, type CalendarEvent, type Holiday } from "@/lib/calendar";
import { HolidayChip } from "./TimeGrid";
import { TaskChip } from "./TaskChip";
import { type CalendarTask } from "@/lib/calendarTasks";
import { iconOf, LayerChip } from "./LayerChip";
import { iconColor, shortLabel, SOURCE_COLOR, type LayerItem } from "@/lib/calendarLayers";
import { dateLocale } from "@/lib/displayState";

const MAX = 3; // chips per cell before "+N more"

// Six-week month grid. Holidays first, then the day's events, the other modules' layers (bills, renewals, birthdays,
// trips, ID expiry), then its To-Do tasks; "+N more" and the date open the day view. Clicking empty space in a cell adds an event on that day.
export function MonthGrid({ month, days, events, holidays, tasks, taskColor, extras, onEvent, onHoliday, onTask, onExtra, onCreate, onDay }: {
  month: Date; days: Date[]; events: CalendarEvent[]; holidays: Holiday[]; tasks: Map<string, CalendarTask[]>; taskColor: (task: CalendarTask) => string; extras: Map<string, LayerItem[]>;
  onEvent: (event: CalendarEvent) => void; onHoliday: (holiday: Holiday) => void; onTask: (task: CalendarTask) => void; onExtra: (item: LayerItem) => void; onCreate: (start: Date) => void; onDay: (day: Date) => void;
}) {
  const todayKey = dateKey(new Date());
  return (
    <>
    <PhoneMonth key={`${month.getFullYear()}-${month.getMonth()}`} month={month} days={days} events={events} holidays={holidays} tasks={tasks} taskColor={taskColor} extras={extras} onEvent={onEvent} onHoliday={onHoliday} onTask={onTask} onExtra={onExtra} />
    <div className="flex h-full min-h-[560px] flex-col max-sm:hidden">
      <div className="grid grid-cols-7 border-b border-surface-muted">
        {days.slice(0, 7).map((d) => <span key={d.getDay()} className="px-2 py-2 text-xs font-medium text-gray-500">{d.toLocaleDateString(dateLocale(), { weekday: "long" })}</span>)}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {days.map((day) => {
          const key = dateKey(day);
          const chips = [
            ...holidays.filter((h) => h.date === key).map((h) => ({ id: h.country + h.name, node: <HolidayChip holiday={h} onClick={() => onHoliday(h)} /> })),
            ...events.filter((e) => (e.allDay ? coversDay(e, key) : dateKey(new Date(e.startsAt)) === key)).map((e) => {
              const color = EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender;
              return {
                id: e.id + e.startsAt,
                node: (
                  <button type="button" onClick={(click) => { click.stopPropagation(); onEvent(e); }} className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-[11px] text-fg hover:bg-surface-muted">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                    {!e.allDay && <span className="shrink-0 text-gray-500">{timeLabel(new Date(e.startsAt))}</span>}
                    <span className="truncate font-medium">{e.title}</span>
                  </button>
                ),
              };
            }),
            ...(extras.get(key) ?? []).map((item) => ({ id: item.id, node: <LayerChip item={item} onClick={onExtra} /> })),
            ...(tasks.get(key) ?? []).map((t) => ({ id: `task-${t.id}`, node: <TaskChip task={t} color={taskColor(t)} onClick={onTask} showTime /> })),
          ];
          const outside = day.getMonth() !== month.getMonth();
          return (
            <div key={key} onClick={() => { const start = new Date(day); start.setHours(9, 0, 0, 0); onCreate(start); }}
              className={`min-w-0 cursor-cell overflow-hidden border-b border-l border-surface-muted p-1 ${outside ? "bg-surface-muted/40" : ""}`}>
              <button type="button" onClick={(click) => { click.stopPropagation(); onDay(day); }}
                className={`mb-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs transition hover:bg-surface-muted ${key === todayKey ? "bg-accent font-bold text-on-accent hover:bg-accent" : outside ? "text-gray-400" : "font-medium"}`}>
                {day.getDate() === 1 ? day.toLocaleDateString(dateLocale(), { month: "short", day: "numeric" }) : day.getDate()}
              </button>
              <div className="space-y-0.5">
                {chips.slice(0, MAX).map((chip) => <div key={chip.id}>{chip.node}</div>)}
                {chips.length > MAX && <button type="button" onClick={(click) => { click.stopPropagation(); onDay(day); }} className="px-1 text-[11px] font-semibold text-accent hover:underline">+{chips.length - MAX} more</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </>
  );
}

const onDayOf = (e: CalendarEvent, key: string) => (e.allDay ? coversDay(e, key) : dateKey(new Date(e.startsAt)) === key);

// Phones: seven 44px columns can't hold chips, so each day shows up to three dots (events in their colours, holidays in
// their country's), and the picked day's events and holidays are listed underneath. Tapping one opens it as on desktop.
function PhoneMonth({ month, days, events, holidays, tasks, taskColor, extras, onEvent, onHoliday, onTask, onExtra }: {
  month: Date; days: Date[]; events: CalendarEvent[]; holidays: Holiday[]; tasks: Map<string, CalendarTask[]>; taskColor: (task: CalendarTask) => string; extras: Map<string, LayerItem[]>;
  onEvent: (event: CalendarEvent) => void; onHoliday: (holiday: Holiday) => void; onTask: (task: CalendarTask) => void; onExtra: (item: LayerItem) => void;
}) {
  const todayKey = dateKey(new Date());
  const inMonth = (d: Date) => d.getMonth() === month.getMonth();
  const [picked, setPicked] = useState(() => (inMonth(new Date()) ? todayKey : dateKey(days.find(inMonth) ?? days[0])));
  const dayHolidays = holidays.filter((h) => h.date === picked);
  const dayEvents = events.filter((e) => onDayOf(e, picked)).sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.localeCompare(b.startsAt));
  const dayTasks = tasks.get(picked) ?? [];
  const dayExtras = extras.get(picked) ?? [];
  const pickedDate = new Date(`${picked}T00:00`);
  return (
    <div className="h-full overflow-y-auto p-2 sm:hidden">
      <div className="grid grid-cols-7">
        {days.slice(0, 7).map((d) => <span key={d.getDay()} className="pb-1 text-center text-[11px] font-semibold text-muted">{d.toLocaleDateString(dateLocale(), { weekday: "narrow" })}</span>)}
        {days.map((day) => {
          const key = dateKey(day);
          const dots = [
            ...holidays.filter((h) => h.date === key).map((h) => HOLIDAY_COLORS[h.country]),
            ...events.filter((e) => onDayOf(e, key)).map((e) => EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender),
            ...(extras.get(key) ?? []).map((item) => SOURCE_COLOR[item.source]),
            ...(tasks.get(key) ?? []).map(taskColor),
          ].slice(0, 3);
          const isPicked = key === picked;
          return (
            <button key={key} type="button" onClick={() => setPicked(key)} aria-pressed={isPicked}
              aria-label={`${day.toLocaleDateString(dateLocale(), { weekday: "long", month: "long", day: "numeric" })}${dots.length ? `, ${dots.length === 3 ? "3 or more" : dots.length} ${dots.length === 1 ? "item" : "items"}` : ""}`}
              className="flex h-11 flex-col items-center justify-center gap-[3px]">
              <span className={`grid h-7 min-w-8 place-items-center rounded-full px-1 text-[13px] tabular-nums ${isPicked ? "bg-accent font-bold text-on-accent" : key === todayKey ? "bg-container font-bold text-on-container" : inMonth(day) ? "font-medium" : "text-muted"}`}>{day.getDate()}</span>
              <span aria-hidden="true" className="flex h-[5px] gap-[3px]">
                {dots.map((color, i) => <span key={i} className="h-[5px] w-[5px] rounded-full" style={{ background: color }} />)}
              </span>
            </button>
          );
        })}
      </div>
      <h3 className="mt-3 px-1 text-sm font-bold">{pickedDate.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })}</h3>
      {dayHolidays.length + dayEvents.length + dayExtras.length + dayTasks.length === 0 ? (
        <p className="px-1 py-2 text-sm text-muted">Nothing on this day.</p>
      ) : (
        <ul className="mt-1 flex flex-col">
          {dayHolidays.map((h) => (
            <li key={h.country + h.name}>
              <button type="button" onClick={() => onHoliday(h)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HOLIDAY_COLORS[h.country] }} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.name}</span>
                <span className="shrink-0 text-xs text-muted">Holiday</span>
              </button>
            </li>
          ))}
          {dayEvents.map((e) => (
            <li key={e.id + e.startsAt}>
              <button type="button" onClick={() => onEvent(e)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender }} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted">{e.allDay ? "All day" : timeLabel(new Date(e.startsAt))}</span>
              </button>
            </li>
          ))}
          {dayExtras.map((item) => (
            <li key={item.id}><LayerRow item={item} onClick={onExtra} /></li>
          ))}
          {dayTasks.map((t) => (
            <li key={`task-${t.id}`}>
              <button type="button" onClick={() => onTask(t)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left">
                <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border-2" style={{ borderColor: taskColor(t), background: t.completed ? taskColor(t) : undefined }} />
                <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${t.completed ? "text-muted line-through" : ""}`}>{t.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted">{t.reminderAt ? timeLabel(new Date(t.reminderAt)) : "Task"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LayerRow({ item, onClick }: { item: LayerItem; onClick: (item: LayerItem) => void }) {
  const Icon = iconOf(item);
  return (
    <button type="button" onClick={() => onClick(item)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left">
      <Icon size={14} className="shrink-0" style={{ color: iconColor(item.source) }} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.title}</span>
      <span className="shrink-0 text-xs text-muted">{shortLabel(item)}</span>
    </button>
  );
}
