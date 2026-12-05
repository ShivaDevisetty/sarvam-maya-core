"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { Repeat } from "@/components/icons/lucide";
import { COUNTRY_NAME, EVENT_COLORS, HOLIDAY_COLORS, coversDay, dateKey, layoutDay, minutesOn, timeLabel, tint, type CalendarEvent, type Holiday } from "@/lib/calendar";
import { atMinutes, dragSpan, editableSpan, savedTimes, type Gesture, type Span } from "@/lib/calendarGesture";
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
// A one-off timed event can also be dragged to another time or shown day, or stretched from its top or bottom edge
// (15-minute steps, at least 15 minutes, never past midnight); the new time is confirmed before onMove saves it.
// Repeating, all-day and overnight events open as before; the event form stays the way to change them, and the
// keyboard and phone way to change any time.
type Slot = { kind: "event"; event: CalendarEvent } | { kind: "task"; task: CalendarTask };
type Preview = { id: string; fromDay: number; day: number; span: Span; ok: boolean };
type Drag = { event: CalendarEvent; gesture: Gesture; pointer: number; x: number; y: number; from: Span; fromDay: number; grab: number; armed: boolean; started: boolean; moved: number; timer?: number; last?: Preview };
type Change = { event: CalendarEvent; startsAt: string; endsAt: string | null; text: string; was: string };
export function TimeGrid({ days, events, holidays, tasks, taskColor, extras, onEvent, onHoliday, onTask, onExtra, onCreate, onDay, onMove }: {
  days: Date[]; events: CalendarEvent[]; holidays: Holiday[]; tasks: Map<string, CalendarTask[]>; taskColor: (task: CalendarTask) => string; extras: Map<string, LayerItem[]>;
  onEvent: (event: CalendarEvent) => void; onHoliday: (holiday: Holiday) => void; onTask: (task: CalendarTask) => void; onExtra: (item: LayerItem) => void; onCreate: (start: Date) => void; onDay: (day: Date) => void;
  onMove: (event: CalendarEvent, startsAt: string, endsAt: string | null) => Promise<string | null>; // null when saved, else why not
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLDivElement | null)[]>([]);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [now, setNow] = useState(new Date());
  const [preview, setPreview] = useState<Preview | null>(null);
  const [change, setChange] = useState<(Change & { id: string; fromDay: number; day: number; span: Span }) | null>(null);
  const [saving, setSaving] = useState<{ id: string; startsAt: string; endsAt: string | null } | null>(null);
  const [flash, setFlash] = useState<{ id: string; ok: boolean } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: HOUR * 7.5 }); }, []); // open at the working day, like Outlook
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(null), notice.error ? 7000 : 3500); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { if (!flash) return; const timer = setTimeout(() => setFlash(null), 1600); return () => clearTimeout(timer); }, [flash]);
  useEffect(() => { if (change) saveButton.current?.focus({ preventScroll: true }); }, [change]);
  // Once a drag has started on a touch screen, the page mustn't scroll under it (only a non-passive listener can stop that).
  useEffect(() => {
    const element = scroller.current;
    const hold = (touch: TouchEvent) => { if (drag.current?.started) touch.preventDefault(); };
    element?.addEventListener("touchmove", hold, { passive: false });
    return () => element?.removeEventListener("touchmove", hold);
  }, []);
  useEffect(() => {
    const escape = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      if (drag.current?.started) { key.preventDefault(); cancelDrag(); }
      else if (change) { key.preventDefault(); setChange(null); setNotice({ text: "Change cancelled.", error: false }); }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [change]);
  const cols = { gridTemplateColumns: `3.75rem repeat(${days.length}, minmax(0, 1fr))` };
  const todayKey = dateKey(now);
  // While a change saves, the event shows at its new time; if the save fails it goes back.
  const shown = saving ? events.map((e) => (e.id === saving.id ? { ...e, startsAt: saving.startsAt, endsAt: saving.endsAt } : e)) : events;
  const busy = !!(saving || change);
  const dayLabel = (day: Date) => day.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" });
  const spanLabel = (day: Date, span: Span) => `${timeLabel(atMinutes(day, span.start))} – ${timeLabel(atMinutes(day, span.end))}`;
  const minutesAt = (y: number, day: number) => ((y - (columns.current[day]?.getBoundingClientRect().top ?? 0)) / HOUR) * 60;
  function dayAt(x: number) {
    const rects = columns.current.slice(0, days.length).map((c) => c?.getBoundingClientRect());
    const inside = rects.findIndex((r) => r && x >= r.left && x < r.right);
    return inside >= 0 ? inside : x < (rects[0]?.left ?? 0) ? 0 : days.length - 1;
  }

  function startDrag(started: Drag) {
    started.started = true;
    try { body.current?.setPointerCapture(started.pointer); } catch { /* the pointer already lifted */ }
    setPreview({ id: started.event.id, fromDay: started.fromDay, day: started.fromDay, span: started.from, ok: true });
  }
  function cancelDrag(text = "Move cancelled. It's back where it was.") {
    window.clearTimeout(drag.current?.timer);
    drag.current = null;
    setPreview(null);
    setNotice({ text, error: false });
  }
  function pointerDown(down: PointerEvent<HTMLDivElement>) {
    if (drag.current || (down.pointerType === "mouse" && down.button !== 0)) return;
    const target = (down.target as HTMLElement).closest<HTMLElement>("[data-event]");
    const event = target && shown.find((e) => e.id === target.dataset.event);
    const from = event && editableSpan(event);
    if (!target || !event || !from) return; // a tap still opens it
    if (busy) { setNotice({ text: saving ? "One change at a time: wait for this one to save." : "Save or cancel the change below first.", error: false }); return; }
    const edge = (down.target as HTMLElement).closest<HTMLElement>("[data-edge]")?.dataset.edge as Gesture | undefined;
    const fromDay = Number(target.dataset.day);
    const started: Drag = { event, gesture: edge ?? "move", pointer: down.pointerId, x: down.clientX, y: down.clientY, from, fromDay, grab: minutesAt(down.clientY, fromDay) - from.start,
      armed: down.pointerType !== "touch" || !!edge, started: false, moved: 0 };
    // On a touch screen a drag starts after a short hold, so a swipe still scrolls the grid.
    if (!started.armed) started.timer = window.setTimeout(() => { if (drag.current === started && !started.started) { started.armed = true; startDrag(started); } }, 380);
    drag.current = started;
  }
  function pointerMove(move: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || move.pointerId !== current.pointer) return;
    current.moved = Math.max(current.moved, Math.hypot(move.clientX - current.x, move.clientY - current.y));
    if (!current.started) {
      if (!current.armed) { if (current.moved > 8) { window.clearTimeout(current.timer); drag.current = null; } return; } // a scroll
      if (current.moved < 5) return;
      startDrag(current);
    }
    const day = current.gesture === "move" ? dayAt(move.clientX) : current.fromDay;
    const { span, ok } = dragSpan(current.gesture, current.from, minutesAt(move.clientY, day), current.grab);
    current.last = { id: current.event.id, fromDay: current.fromDay, day, span, ok };
    setPreview(current.last);
    const view = scroller.current?.getBoundingClientRect(), top = head.current?.getBoundingClientRect().bottom ?? 0;
    if (view && move.clientY < top + 24) scroller.current?.scrollBy({ top: -12 });
    else if (view && move.clientY > view.bottom - 24) scroller.current?.scrollBy({ top: 12 });
  }
  function pointerUp(up: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || up.pointerId !== current.pointer) return;
    window.clearTimeout(current.timer);
    drag.current = null;
    if (!current.started) return; // a click or tap: the event opens as before
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    const last = current.last;
    setPreview(null);
    if (!last || (last.day === current.fromDay && last.span.start === current.from.start && last.span.end === current.from.end)) return;
    if (!last.ok) { setNotice({ text: `Events can't run past midnight yet, so “${current.event.title}” is back where it was.`, error: false }); return; }
    const times = savedTimes(days[last.day], last.span, current.gesture, !!current.event.endsAt);
    const to = `${dayLabel(days[last.day])}, ${spanLabel(days[last.day], last.span)}`, was = `${dayLabel(days[current.fromDay])}, ${spanLabel(days[current.fromDay], current.from)}`;
    setChange({ event: current.event, ...times, id: current.event.id, fromDay: current.fromDay, day: last.day, span: last.span, was,
      text: `${current.gesture === "move" ? "Move" : "Change"} “${current.event.title}” to ${to}? It was ${was}.` });
  }
  async function save() {
    if (!change) return;
    const { event, startsAt, endsAt, was } = change;
    setChange(null);
    setSaving({ id: event.id, startsAt, endsAt });
    const error = await onMove(event, startsAt, endsAt);
    setSaving(null);
    setFlash({ id: event.id, ok: !error });
    setNotice(error ? { text: `Couldn't save “${event.title}”: ${error} It's back at ${was}.`, error: true } : { text: `Saved “${event.title}”.`, error: false });
  }

  function create(event: MouseEvent<HTMLDivElement>, day: Date) {
    if (suppressClick.current) return;
    const minutes = Math.floor(((event.clientY - event.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30;
    const start = new Date(day);
    start.setHours(0, minutes, 0, 0);
    onCreate(start);
  }

  return (
    <div ref={scroller} dir="ltr" className="relative h-full overflow-auto"> {/* hours and day columns keep their screen positions in RTL */}
      <div ref={head} className="sticky top-0 z-20 border-b border-surface-muted bg-surface">
        <div className="grid" style={cols}>
          <div />
          {days.map((day) => {
            const today = dateKey(day) === todayKey;
            return (
              <button key={dateKey(day)} type="button" onClick={() => onDay(day)} title="Open this day"
                className={`border-s border-t-[3px] border-s-surface-muted px-2 pb-1.5 pt-1 text-start transition hover:bg-surface-muted/60 ${today ? "border-t-accent" : "border-t-transparent"}`}>
                <span className={`block text-xs ${today ? "font-bold text-accent" : "text-muted"}`}>{day.toLocaleDateString(dateLocale(), { weekday: days.length > 5 ? "short" : "long" })}</span>
                <span className={`block text-xl leading-tight ${today ? "font-bold text-accent" : "font-light text-fg"}`}>{day.getDate()}</span>
              </button>
            );
          })}
        </div>
        <div className="grid" style={cols}>
          <span className="self-center pe-2 text-end text-[10px] text-muted">All day</span>
          {days.map((day) => {
            const key = dateKey(day);
            return (
              <div key={key} className="min-h-7 space-y-0.5 border-s border-surface-muted p-0.5" style={key === todayKey ? { background: tint("var(--accent)", 6) } : undefined}>
                {holidays.filter((h) => h.date === key).map((h) => <HolidayChip key={h.country + h.name} holiday={h} onClick={() => onHoliday(h)} />)}
                {events.filter((e) => e.allDay && coversDay(e, key)).map((e) => {
                  const color = EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender;
                  return <button key={e.id + e.startsAt} type="button" onClick={() => onEvent(e)} style={{ background: tint(color, 26), borderLeft: `3px solid ${color}` }}
                    className="block w-full truncate rounded px-1.5 py-0.5 text-start text-[11px] font-semibold text-fg">{e.title}</button>;
                })}
                {(extras.get(key) ?? []).map((item) => <LayerChip key={item.id} item={item} onClick={onExtra} />)}
                {(tasks.get(key) ?? []).filter((t) => !taskSpan(t)).map((t) => <TaskChip key={t.id} task={t} color={taskColor(t)} onClick={onTask} />)}
              </div>
            );
          })}
        </div>
      </div>

      <div ref={body} className={`grid ${preview ? "cursor-grabbing select-none" : ""}`} style={cols} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
        onPointerCancel={(cancel) => { if (drag.current?.pointer === cancel.pointerId) { if (drag.current.started) cancelDrag(); else { window.clearTimeout(drag.current.timer); drag.current = null; } } }}
        onLostPointerCapture={(lost) => { if (drag.current?.started && drag.current.pointer === lost.pointerId) cancelDrag(); }}
        onContextMenu={(menu) => { if ((menu.target as HTMLElement).closest("[data-event]")) menu.preventDefault(); }}>
        <div className="relative" style={{ height: HOUR * 24 }}>
          {Array.from({ length: 23 }, (_, i) => (
            <span key={i} className="absolute end-2 -translate-y-1/2 text-[10px] font-medium uppercase text-muted" style={{ top: HOUR * (i + 1) }}>
              {new Date(2000, 0, 1, i + 1).toLocaleTimeString(dateLocale(), { hour12: hour12(),  hour: "numeric" })}
            </span>
          ))}
        </div>
        {days.map((day, index) => {
          const key = dateKey(day);
          const placed = layoutDay<Slot>([
            ...shown.filter((e) => !e.allDay).flatMap((e) => {
              const span = minutesOn(e, day);
              return span ? [{ item: { kind: "event" as const, event: e }, start: span[0], end: Math.max(span[1], span[0] + 30) }] : [];
            }),
            ...(tasks.get(key) ?? []).flatMap((t) => { const span = taskSpan(t); return span ? [{ item: { kind: "task" as const, task: t }, start: span[0], end: span[1] }] : []; }),
          ]);
          const nowMinutes = now.getHours() * 60 + now.getMinutes();
          return (
            <div key={key} ref={(element) => { columns.current[index] = element; }} onClick={(event) => create(event, day)} className="relative cursor-cell border-s border-surface-muted"
              style={{ height: HOUR * 24, backgroundImage: `linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(${HALF} 1px, transparent 1px)`, backgroundSize: `100% ${HOUR}px, 100% ${HOUR / 2}px`, backgroundColor: key === todayKey ? tint("var(--accent)", 6) : undefined }}>
              {placed.map(({ item, start, end, col, cols: n }) => {
                const box = { top: (start / 60) * HOUR + 1, height: ((end - start) / 60) * HOUR - 2, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)` };
                if (item.kind === "task") return <TaskBlock key={`task-${item.task.id}`} task={item.task} color={taskColor(item.task)} onClick={onTask} style={box} />;
                const e = item.event;
                const color = EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender;
                const height = ((end - start) / 60) * HOUR - 2;
                const movable = !!editableSpan(e);
                const left = (preview?.id === e.id && preview.fromDay === index) || (change?.id === e.id && change.fromDay === index);
                const state = saving?.id === e.id ? "saving" : flash?.id === e.id ? (flash.ok ? "saved" : "failed") : null;
                return (
                  <button key={e.id + e.startsAt} type="button" onClick={(click) => { click.stopPropagation(); if (!suppressClick.current) onEvent(e); }}
                    data-event={movable ? e.id : undefined} data-day={index}
                    title={`${e.title}\n${timeLabel(new Date(e.startsAt))}${e.endsAt ? ` – ${timeLabel(new Date(e.endsAt))}` : ""}${e.location ? `\n${e.location}` : ""}${movable ? "\nDrag to move, or pull the top or bottom edge" : ""}`}
                    className={`group absolute overflow-hidden rounded-md px-1.5 py-1 text-start text-[11px] leading-tight text-fg shadow-sm transition hover:z-10 hover:brightness-95 motion-reduce:transition-none ${movable ? "cursor-grab touch-manipulation [-webkit-touch-callout:none]" : ""} ${left ? "opacity-40 outline-dashed outline-1 -outline-offset-1" : ""} ${state === "saved" ? "ring-2 ring-income" : state === "failed" ? "ring-2 ring-danger" : ""}`}
                    style={{ top: (start / 60) * HOUR + 1, height, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)`, borderLeft: `3px solid ${color}`, outlineColor: left ? color : undefined,
                      background: state === "saving" ? `repeating-linear-gradient(135deg, transparent 0 6px, ${LINE} 6px 12px), ${tint(color, 24)}` : tint(color, 24) }}>
                    {movable && end - start >= 30 && <>
                      <span data-edge="start" aria-hidden className="absolute inset-x-0 -top-0.5 z-10 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:h-3.5"><span className="absolute left-1/2 top-1/2 h-[3px] w-5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 transition-opacity group-focus-visible:opacity-80 [@media(pointer:coarse)]:opacity-60 [@media(hover:hover)]:group-hover:opacity-80" style={{ background: color }} /></span>
                      <span data-edge="end" aria-hidden className="absolute inset-x-0 -bottom-0.5 z-10 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:h-3.5"><span className="absolute left-1/2 top-1/2 h-[3px] w-5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 transition-opacity group-focus-visible:opacity-80 [@media(pointer:coarse)]:opacity-60 [@media(hover:hover)]:group-hover:opacity-80" style={{ background: color }} /></span>
                    </>}
                    <span className="block truncate font-semibold">{e.title}</span>
                    {height > 30 && <span className="block truncate opacity-75">{state === "saving" ? "Saving…" : e.location || `${timeLabel(new Date(e.startsAt))}${e.endsAt ? ` – ${timeLabel(new Date(e.endsAt))}` : ""}`}</span>}
                    {e.repeatRule !== "none" && height > 30 && <Repeat size={11} className="absolute bottom-1 end-1 opacity-60" aria-label="Repeats" />}
                  </button>
                );
              })}
              {(() => {
                // The dragged event at its new time, or the change waiting for Save.
                const at = preview ? { id: preview.id, day: preview.day, span: preview.span, ok: preview.ok } : change ? { id: change.id, day: change.day, span: change.span, ok: true } : null;
                const event = at && at.day === index ? shown.find((x) => x.id === at.id) : null;
                if (!at || !event) return null;
                const color = at.ok ? EVENT_COLORS[event.color] ?? EVENT_COLORS.lavender : "var(--danger)";
                return (
                  <div aria-hidden className={`pointer-events-none absolute z-20 rounded-md px-1.5 py-1 text-[11px] leading-tight text-fg shadow-card ring-2 ${at.ok ? "ring-accent" : "ring-danger"}`}
                    style={{ top: (at.span.start / 60) * HOUR + 1, height: Math.max(((at.span.end - at.span.start) / 60) * HOUR - 2, 12), left: 2, right: 2, background: tint(color, at.ok ? 32 : 14), borderLeft: `3px solid ${color}` }}>
                    <span className={`absolute start-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-surface ${at.ok ? "bg-fg" : "bg-danger"} ${at.span.start < 45 ? "top-full mt-1" : "bottom-full mb-1"}`}>
                      {at.ok ? `${dayLabel(days[at.day])} · ${spanLabel(days[at.day], at.span)}` : "Can't run past midnight"}
                    </span>
                    <span className="block truncate font-semibold">{event.title}</span>
                  </div>
                );
              })()}
              {key === todayKey && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger" style={{ top: (nowMinutes / 60) * HOUR }}>
                  <span className="absolute -start-1 -top-[3px] h-2 w-2 rounded-full bg-danger" />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {(change || notice) && (
        <div className="pointer-events-none sticky bottom-3 z-30 flex justify-center px-3">
          {change ? (
            <div role="group" aria-label="Confirm the change" className="liquid-glass pointer-events-auto flex w-full max-w-xl flex-wrap items-center gap-3 rounded-card px-4 py-3 text-sm">
              <p className="min-w-0 flex-1">{change.text}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setChange(null); setNotice({ text: "Change cancelled.", error: false }); }} className="hit h-9 rounded-full border border-line px-4 font-semibold hover:bg-surface-muted">Cancel</button>
                <button ref={saveButton} type="button" onClick={save} className="hit h-9 rounded-full bg-accent px-4 font-semibold text-on-accent">Save</button>
              </div>
            </div>
          ) : notice && (
            <p role={notice.error ? "alert" : "status"} className="liquid-glass pointer-events-auto flex w-full max-w-xl items-start gap-2.5 rounded-card px-4 py-3 text-sm">
              <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notice.error ? "bg-danger" : "bg-income"}`} />{notice.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function HolidayChip({ holiday, onClick }: { holiday: Holiday; onClick: () => void }) {
  const color = HOLIDAY_COLORS[holiday.country];
  return (
    <button type="button" onClick={(click) => { click.stopPropagation(); onClick(); }} title={`${holiday.name} (${COUNTRY_NAME[holiday.country]}${holiday.kind === "observance" ? ", observance" : ""})`}
      style={{ background: tint(color, holiday.kind === "public" ? 24 : 10), borderLeft: `3px solid ${color}` }}
      className={`flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-start text-[11px] text-fg ${holiday.kind === "public" ? "font-semibold" : ""}`}>
      <span className="min-w-0 flex-1 truncate">{holiday.name}</span>
      <span className="shrink-0 text-[9px] font-bold opacity-60">{holiday.country}</span>
    </button>
  );
}
