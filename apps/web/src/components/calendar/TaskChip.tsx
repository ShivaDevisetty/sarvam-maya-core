"use client";

import Link from "next/link";
import { Check, X } from "@/components/icons/lucide";
import { tint, timeLabel } from "@/lib/calendar";
import { taskMinutes, type CalendarTask } from "@/lib/calendarTasks";
import { searchHref } from "@/lib/searchCore";
import { dateLocale } from "@/lib/displayState";

// A To-Do task in Calendar: outlined (events are filled), a small tick circle, in its list's colour (`color`, the
// list's look, which the grid looks up once).
export const taskTime = (t: CalendarTask) => (t.reminderAt ? timeLabel(new Date(t.reminderAt)) : null);

function Ring({ task, color }: { task: CalendarTask; color: string }) {
  return <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: color, background: task.completed ? color : undefined }} />;
}

// Month cells and the all-day row.
export function TaskChip({ task, color, onClick, showTime = false }: { task: CalendarTask; color: string; onClick: (task: CalendarTask) => void; showTime?: boolean }) {
  const time = showTime ? taskTime(task) : null;
  return (
    <button type="button" onClick={(click) => { click.stopPropagation(); onClick(task); }} title={`${task.title} (To-Do · ${task.list})`}
      style={{ background: tint(color, 10), boxShadow: `inset 0 0 0 1px ${tint(color, 45)}` }}
      className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[11px] text-fg">
      <Ring task={task} color={color} />
      <span className="sr-only">Task:</span>
      {time && <span className="shrink-0 text-muted">{time}</span>}
      <span className={`min-w-0 truncate font-medium ${task.completed ? "text-muted line-through" : ""}`}>{task.title}</span>
    </button>
  );
}

// A timed task in Week and Day, placed by the grid.
export function TaskBlock({ task, color, onClick, style }: { task: CalendarTask; color: string; onClick: (task: CalendarTask) => void; style: React.CSSProperties }) {
  return (
    <button type="button" onClick={(click) => { click.stopPropagation(); onClick(task); }} title={`${task.title}\n${taskTime(task)} · To-Do · ${task.list}`}
      className="absolute flex items-start gap-1 overflow-hidden rounded-md px-1.5 py-1 text-left text-[11px] leading-tight text-fg transition hover:z-10"
      style={{ ...style, background: tint(color, 10), boxShadow: `inset 0 0 0 1px ${tint(color, 50)}` }}>
      <span className="mt-0.5"><Ring task={task} color={color} /></span>
      <span className="sr-only">Task:</span>
      <span className={`min-w-0 truncate font-semibold ${task.completed ? "text-muted line-through" : ""}`}>{task.title}</span>
    </button>
  );
}

// Opened from Calendar (inside the page's Modal, like the holiday panel): tick it off, move it to the next day, or
// open it in To-Do.
export function TaskDetail({ task, color, onClose, onToggle, onLater }: { task: CalendarTask; color: string; onClose: () => void; onToggle: () => void; onLater: () => void }) {
  const day = task.dueDate ? new Date(`${task.dueDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : null;
  return (
    <div className="relative rounded-card liquid-glass p-6">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 top-4 rounded-full bg-surface-muted p-2 text-muted"><X size={16} /></button>
      <p className="pr-10 text-xs font-semibold uppercase tracking-widest text-muted">To-Do task · {task.list}</p>
      <div className="mt-3 flex items-center gap-3 pr-8">
        <button type="button" onClick={onToggle} aria-label={task.completed ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`}
          className="hit grid h-7 w-7 shrink-0 place-items-center rounded-full border-[2.5px]" style={{ borderColor: color, background: task.completed ? color : undefined }}>
          {task.completed && <Check size={14} strokeWidth={3} className="text-surface" />}
        </button>
        <h2 className={`min-w-0 break-words text-2xl font-bold ${task.completed ? "text-muted line-through" : ""}`}>{task.title}</h2>
      </div>
      {day && <p className="mt-2 text-sm text-muted">{day}{taskMinutes(task) !== null ? ` · ${taskTime(task)}` : ""}</p>}
      {task.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted">{task.notes}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onToggle} className="h-11 rounded-full bg-accent px-5 text-sm font-bold text-on-accent">{task.completed ? "Not done" : "Mark done"}</button>
        {!task.completed && <button type="button" onClick={onLater} className="h-11 rounded-full border border-line px-4 text-sm font-bold hover:bg-surface-muted">Move to the next day</button>}
        <Link href={searchHref.task(task.id, task.list, task.completed)} className="inline-flex h-11 items-center px-3 text-sm font-bold text-accent hover:underline">Open in To-Do</Link>
      </div>
    </div>
  );
}
