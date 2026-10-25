"use client";

import { EVENT_COLORS, coversDay, dateKey, timeLabel, type CalendarEvent, type Holiday } from "@/lib/calendar";
import { HolidayChip } from "./TimeGrid";
import { dateLocale } from "@/lib/displayState";

const MAX = 3; // chips per cell before "+N more"

// Six-week month grid. Holidays first, then the day's events; "+N more" and the date open the day view.
// Clicking empty space in a cell adds an event on that day.
export function MonthGrid({ month, days, events, holidays, onEvent, onHoliday, onCreate, onDay }: {
  month: Date; days: Date[]; events: CalendarEvent[]; holidays: Holiday[];
  onEvent: (event: CalendarEvent) => void; onHoliday: (holiday: Holiday) => void; onCreate: (start: Date) => void; onDay: (day: Date) => void;
}) {
  const todayKey = dateKey(new Date());
  return (
    <div className="flex h-full min-h-[560px] flex-col">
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
  );
}
