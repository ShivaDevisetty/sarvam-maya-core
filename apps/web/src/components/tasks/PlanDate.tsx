"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, CalendarX, Sun, Sunrise } from "@/components/icons/lucide";
import { addDays, nextWeek } from "@/lib/taskDates";
import { dateLocale } from "@/lib/displayState";

const short = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// A button that opens a small "plan it for" menu: Today, Tomorrow, Next week, any date, or no date (Microsoft To Do).
// The menu is fixed to the viewport so the task list's rounded, overflow-hidden box doesn't clip it.
export function PlanDate({ value, today, onChange, label, className, children }: {
  value: string | null; today: string; onChange: (ymd: string | null) => void; label: string; className?: string; children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); btn.current?.focus(); } };
    const onScroll = (e: Event) => { if (!menu.current?.contains(e.target as Node)) close(); };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    menu.current?.querySelector<HTMLElement>("button")?.focus();
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); window.removeEventListener("resize", close); window.removeEventListener("scroll", onScroll, true); };
  }, [pos]);

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btn.current!.getBoundingClientRect();
    const top = r.bottom + 236 > window.innerHeight ? Math.max(8, r.top - 236) : r.bottom + 4; // open upwards near the bottom
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 248)), top });
  };
  const pick = (ymd: string | null) => { onChange(ymd); setPos(null); };
  const option = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-muted";

  return (
    <>
      <button ref={btn} type="button" aria-label={label} aria-expanded={!!pos} title={label} onClick={toggle} className={className}>{children}</button>
      {pos && (
        <div ref={menu} role="dialog" aria-label={label} style={pos} className="fixed z-50 w-60 rounded-card liquid-glass p-2">
          <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Plan for</p>
          <button type="button" className={option} onClick={() => pick(today)}><Sun size={16} className="text-accent" />Today<span className="ml-auto text-xs text-gray-500">{short(today).split(" ")[0]}</span></button>
          <button type="button" className={option} onClick={() => pick(addDays(today, 1))}><Sunrise size={16} className="text-accent" />Tomorrow<span className="ml-auto text-xs text-gray-500">{short(addDays(today, 1)).split(" ")[0]}</span></button>
          <button type="button" className={option} onClick={() => pick(nextWeek(today))}><CalendarDays size={16} className="text-accent" />Next week<span className="ml-auto text-xs text-gray-500">{short(nextWeek(today))}</span></button>
          <label className="mt-1 flex flex-col gap-1 border-t border-surface-muted px-3 pb-1 pt-2 text-xs font-medium text-gray-500">Pick a date
            <input type="date" value={value ?? ""} onChange={(e) => e.target.value && pick(e.target.value)} className="rounded-xl border border-surface-muted bg-surface-muted px-2.5 py-1.5 text-sm text-[var(--text)] outline-none focus:border-accent" />
          </label>
          {value && <button type="button" className={`${option} mt-1 text-red-700 dark:text-red-400`} onClick={() => pick(null)}><CalendarX size={16} />Remove date</button>}
        </div>
      )}
    </>
  );
}
