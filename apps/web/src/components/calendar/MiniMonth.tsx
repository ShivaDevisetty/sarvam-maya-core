"use client";

import { ChevronLeft, ChevronRight } from "@/components/icons/lucide";
import { addDays, dateKey } from "@/lib/calendar";
import { dateLocale } from "@/lib/displayState";
import { daysIntoWeek, weekStart } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// Small month used in the sidebar (Outlook-style). The shown range is shaded, today is a filled circle,
// and a dot marks days with a holiday or event.
export function MiniMonth({ month, range, marks, onPick, onPrev, onNext }: {
  month: Date; range: [string, string]; marks: Set<string>; onPick: (date: Date) => void; onPrev?: () => void; onNext?: () => void;
}) {
  // Weeks start on Settings > Preferences > First day of the week.
  const { firstDay, dateFormat } = useDisplay();
  const weekday = weekStart(firstDay, dateFormat);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -daysIntoWeek(first, weekday));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const today = dateKey(new Date());
  return (
    <div>
      <div className="mb-1 flex items-center justify-between px-1">
        <p className="text-sm font-semibold">{month.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" })}</p>
        {onPrev && onNext && (
          <div className="flex gap-0.5 text-gray-500">
            <button type="button" onClick={onPrev} aria-label="Previous month" className="rounded-md p-1 hover:bg-surface-muted hover:text-fg"><ChevronLeft size={15} /></button>
            <button type="button" onClick={onNext} aria-label="Next month" className="rounded-md p-1 hover:bg-surface-muted hover:text-fg"><ChevronRight size={15} /></button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-7 text-center text-[11px]">
        {[...WEEKDAYS.slice(weekday), ...WEEKDAYS.slice(0, weekday)].map((d) => <span key={d} className="py-1 font-semibold uppercase text-gray-400">{d}</span>)}
        {days.map((day) => {
          const key = dateKey(day);
          const inRange = key >= range[0] && key <= range[1];
          const outside = day.getMonth() !== month.getMonth();
          return (
            <button key={key} type="button" onClick={() => onPick(day)} aria-label={day.toDateString()}
              className={`relative py-0.5 ${inRange ? "bg-accent/15" : ""} ${outside ? "text-gray-400" : "font-medium"}`}>
              <span className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full transition ${key === today ? "bg-accent font-bold text-on-accent" : "hover:bg-surface-muted"}`}>{day.getDate()}</span>
              {marks.has(key) && key !== today && <span className="absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
