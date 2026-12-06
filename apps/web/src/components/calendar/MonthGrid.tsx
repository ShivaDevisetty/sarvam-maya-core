"use client";

import { dateKey, tint } from "@/lib/calendar";
import { HEAT_TINT, heatOf, plural, type DayItem } from "@/lib/calendarDay";
import { dateLocale } from "@/lib/displayState";

const LINES = 2; // items written in a cell before "+N more" (laptops)

// The month (ADR 0022): each day shaded by how many dates it holds (Fewer to More, in the account's accent), its first
// two items and "+N more" on laptops, coloured dots on phones. Tapping a day picks it; the day panel lists it.
export function MonthGrid({ month, days, itemsOf, selected, onSelect }: {
  month: Date; days: Date[]; itemsOf: (key: string) => DayItem[]; selected: string; onSelect: (key: string) => void;
}) {
  const todayKey = dateKey(new Date());
  return (
    <div className="grid grid-cols-7 gap-1 sm:gap-2">
      {days.slice(0, 7).map((d) => (
        <span key={d.getDay()} aria-hidden className="pb-1 text-center text-[11px] font-semibold text-muted sm:px-2 sm:text-start sm:text-xs">
          <span className="sm:hidden">{d.toLocaleDateString(dateLocale(), { weekday: "narrow" })}</span>
          <span className="max-sm:hidden">{d.toLocaleDateString(dateLocale(), { weekday: "short" })}</span>
        </span>
      ))}
      {days.map((day) => {
        const key = dateKey(day), items = itemsOf(key), heat = heatOf(items.length);
        const outside = day.getMonth() !== month.getMonth(), isToday = key === todayKey, isSelected = key === selected;
        const label = `${day.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })}, ${items.length ? plural(items.length, "date") : "nothing"}${isToday ? ", today" : ""}`;
        const dots = [...new Set(items.map((i) => i.color))].slice(0, 3);
        return (
          <button key={key} type="button" onClick={() => onSelect(key)} aria-pressed={isSelected}
            style={heat ? { background: tint("var(--accent)", HEAT_TINT[heat]) } : undefined}
            className={[
              "relative flex min-w-0 flex-col rounded-xl p-1 text-left max-sm:aspect-square max-sm:items-center max-sm:justify-between sm:min-h-[104px] sm:gap-0.5 sm:rounded-2xl sm:p-2",
              heat ? "" : "border border-line bg-surface",
              outside ? "opacity-75" : "", // still 4.5:1 for its day number on every tint
              isToday ? "ring-2 ring-fg" : isSelected ? "ring-2 ring-accent" : "sm:hover:ring-1 sm:hover:ring-accent",
            ].join(" ")}>
            {/* Named by what the cell shows (WCAG 2.5.3): the full date for screen readers, then the day and its events. */}
            <span className="sr-only">{label}: </span>
            <span className="flex w-full min-w-0 items-center gap-1.5 max-sm:justify-center">
              <span className={`text-[13px] tabular-nums sm:text-sm ${isToday || isSelected ? "font-extrabold" : "font-bold"}`}>{day.getDate()}</span>
              {isToday && <span className="rounded-full bg-fg px-2 py-0.5 text-[10px] font-bold text-surface max-xl:hidden">Today</span>}
              {items.length > 0 && <span aria-hidden className="ms-auto shrink-0 whitespace-nowrap text-[11px] tabular-nums text-fg max-sm:hidden">{items.length}<span className="max-xl:hidden"> {items.length === 1 ? "date" : "dates"}</span></span>}
            </span>
            {items.slice(0, LINES).map((item) => (
              <span key={item.id} className="flex w-full min-w-0 items-center gap-1.5 text-[11px] text-fg max-sm:hidden">
                <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
                <span className="min-w-0 truncate">{item.title} · {item.label}</span>
              </span>
            ))}
            {items.length > LINES && <span className="text-[11px] font-bold text-fg max-sm:hidden">+{items.length - LINES} more</span>}
            {isSelected && isToday && <span aria-hidden className="pointer-events-none absolute -inset-px rounded-2xl ring-2 ring-accent max-sm:rounded-xl sm:-inset-[5px]" />}
            <span aria-hidden className="flex h-[5px] gap-[3px] sm:hidden">{dots.map((c) => <span key={c} className="h-[5px] w-[5px] rounded-full" style={{ background: c }} />)}</span>
          </button>
        );
      })}
    </div>
  );
}
