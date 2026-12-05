"use client";

import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";

// Calendar's "My calendars" in a sheet (ADR 0022), grouped. The rules are the ones the old side list had: finished tasks
// only under To-Do; observances and state days apply to both holiday calendars; choices are kept on this device.
export type CalendarToggle = { key: string; label: string; color: string; on: boolean; sub?: boolean; muted?: boolean; disabled?: boolean; note?: string };

export function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange}
      className={`hit relative h-[26px] w-11 shrink-0 rounded-full transition-colors duration-150 ease-out motion-reduce:transition-none disabled:opacity-50 ${on ? "bg-accent" : "bg-line"}`}>
      <span aria-hidden className={`absolute start-[3px] top-[3px] h-5 w-5 rounded-full bg-surface transition-transform duration-150 ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none ${on ? "translate-x-[18px] rtl:-translate-x-[18px]" : ""}`} />
    </button>
  );
}

export function CalendarsSheet({ groups, onToggle, onClose }: { groups: { title: string; items: CalendarToggle[] }[]; onToggle: (key: string) => void; onClose: () => void }) {
  return (
    <Sheet label="Calendars" onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-2xl font-bold">Calendars</h2><p className="mt-1 text-sm text-muted">Choose what shows on the calendar. Kept on this device.</p></div>
        <SheetCloseButton className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-muted text-muted" />
      </div>
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <p className="mb-1 mt-2 text-xs font-bold uppercase tracking-wider text-muted">{g.title}</p>
          <ul>
            {g.items.map((t) => (
              <li key={t.key} className={`flex min-h-12 items-center gap-3 border-t border-line first:border-t-0 ${t.sub ? "ps-6" : ""} ${t.disabled ? "opacity-60" : ""}`}>
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.color }} />
                <span className={`min-w-0 flex-1 text-sm ${t.muted ? "text-muted" : "font-medium"}`}>{t.label}{t.note && <span className="block text-[11px] text-expense">{t.note}</span>}</span>
                <Switch on={t.on} label={t.label} disabled={t.disabled} onChange={() => onToggle(t.key)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
