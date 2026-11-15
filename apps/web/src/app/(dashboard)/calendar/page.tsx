"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "@/components/icons/lucide";
import { EventDetail } from "@/components/calendar/EventDetail";
import { EventForm } from "@/components/calendar/EventForm";
import { MiniMonth } from "@/components/calendar/MiniMonth";
import { MonthGrid } from "@/components/calendar/MonthGrid";
import { TimeGrid } from "@/components/calendar/TimeGrid";
import { TaskDetail, taskTime } from "@/components/calendar/TaskChip";
import { LayerDetail } from "@/components/calendar/LayerChip";
import { itemsByDay, LAYER_SOURCES, SOURCE_COLOR, SOURCE_LABEL, type LayerItem, type LayerSource } from "@/lib/calendarLayers";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Fab } from "@/components/ui/Fab";
import { useDisplay } from "@/components/DisplayProvider";
import { daysIntoWeek, weekStart } from "@/lib/display";
import { COUNTRY_NAME, HOLIDAY_COLORS, addDays, dateKey, startOfDay, type CalendarEvent, type Holiday, type HolidayCountry } from "@/lib/calendar";
import { dateLocale, hour12 } from "@/lib/displayState";
import { shownTasks, taskDay, tasksByDay, tasksOn, type CalendarTask } from "@/lib/calendarTasks";
import { addDays as nextDayKey, timeOnDay } from "@/lib/taskDates";
import { useLooks } from "@/lib/useLooks";

type View = "day" | "workweek" | "week" | "month";
const VIEWS: { value: View; label: string }[] = [{ value: "day", label: "Day" }, { value: "workweek", label: "Work week" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }];
type Layers = { mine: boolean; tasks: boolean; tasksDone: boolean; US: boolean; IN: boolean; observances: boolean } & Record<LayerSource, boolean>;
const LAYERS_KEY = "calendar.layers";
// "tasks": your To-Do tasks on their days (read from To-Do, not copied); "tasksDone": finished ones too.
// Bills, renewals, birthdays, trips and ID expiry: read from their modules (GET /api/calendar/layers), all on to start.
const DEFAULT_LAYERS: Layers = { mine: true, tasks: true, tasksDone: false, US: true, IN: true, observances: true, bills: true, renewals: true, birthdays: true, trips: true, ids: true };

// Weeks start on Settings > Preferences > First day of the week; the work week is always Monday to Friday.
function visibleDays(view: View, anchor: Date, start: number) {
  const day = startOfDay(anchor);
  if (view === "day") return [day];
  if (view === "month") { const first = new Date(day.getFullYear(), day.getMonth(), 1); return Array.from({ length: 42 }, (_, i) => addDays(first, i - daysIntoWeek(first, start))); }
  if (view === "week") { const first = addDays(day, -daysIntoWeek(day, start)); return Array.from({ length: 7 }, (_, i) => addDays(first, i)); }
  const monday = addDays(day, -daysIntoWeek(day, 1));
  return Array.from({ length: 5 }, (_, i) => addDays(monday, i));
}

function step(view: View, anchor: Date, dir: 1 | -1) {
  if (view === "month") return new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
  return addDays(anchor, view === "day" ? dir : 7 * dir);
}

export default function CalendarPage() {
  const [mounted, setMounted] = useState(false);
  const [anchor, setAnchor] = useState(() => new Date());
  const [view, setView] = useState<View>("month");
  const [mini, setMini] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [holidays, setHolidays] = useState<Record<number, Holiday[]>>({});
  const [failed, setFailed] = useState<string[]>([]);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null);
  const [openHoliday, setOpenHoliday] = useState<Holiday | null>(null);
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [todayList, setTodayList] = useState<CalendarTask[]>([]); // today's tasks, for the agenda whatever range is shown
  const taskRequest = useRef(0);
  const [extras, setExtras] = useState<LayerItem[]>([]); // the shown days' bills, renewals, birthdays, trips, ID expiry
  const [todayExtras, setTodayExtras] = useState<LayerItem[]>([]);
  const [openExtra, setOpenExtra] = useState<LayerItem | null>(null);
  const extraRequest = useRef(0);
  const [openTask, setOpenTask] = useState<CalendarTask | null>(null);
  const { lookOf } = useLooks();
  const [form, setForm] = useState<{ event: CalendarEvent | null; start: Date } | null>(null);

  // Today's date and the locale differ between server and browser, so everything renders after mount.
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const at = new Date(params.get("at") ?? "");
    if (!Number.isNaN(at.getTime())) { setAnchor(at); setMini(at); }
    wanted.current = params.get("open");
    try { setLayers({ ...DEFAULT_LAYERS, ...JSON.parse(localStorage.getItem(LAYERS_KEY) ?? "{}") }); } catch { /* keep defaults */ }
  }, []);
  function toggle(key: keyof Layers) {
    setLayers((current) => { const next = { ...current, [key]: !current[key] }; try { localStorage.setItem(LAYERS_KEY, JSON.stringify(next)); } catch { /* not saved */ } return next; });
  }

  const { firstDay, dateFormat } = useDisplay();
  const start = weekStart(firstDay, dateFormat);
  const days = useMemo(() => visibleDays(view, anchor, start), [view, anchor, start]);
  const rangeStart = days[0];
  const rangeEnd = addDays(days[days.length - 1], 1);

  async function loadEvents() {
    const response = await fetch(`/api/calendar?start=${rangeStart.toISOString()}&end=${rangeEnd.toISOString()}`);
    if (!response.ok) return;
    const rows: CalendarEvent[] = await response.json();
    setEvents(rows);
    // A search result (?at=...&open=<id>): opened if this first range has it, and not waited for after that.
    if (wanted.current) {
      const found = rows.find((e) => e.id === wanted.current);
      wanted.current = null;
      if (found) setOpenEvent(found);
      const url = new URL(window.location.href);
      url.searchParams.delete("open");
      url.searchParams.delete("at");
      window.history.replaceState(window.history.state, "", url);
    }
  }
  useEffect(() => { if (mounted) loadEvents(); }, [mounted, rangeStart.getTime(), rangeEnd.getTime()]);

  // The To-Do layer: the shown days' tasks, read from To-Do (a range of at most 42 days). Only the newest request's
  // answer is kept, so paging quickly can't leave an older range's tasks on screen.
  async function loadTasks() {
    const asked = ++taskRequest.current;
    const today = dateKey(new Date()), inRange = today >= dateKey(rangeStart) && today < dateKey(rangeEnd);
    const [range, todays] = await Promise.all([
      fetch(`/api/tasks?from=${dateKey(rangeStart)}&to=${dateKey(rangeEnd)}`).then((r) => (r.ok ? r.json() as Promise<CalendarTask[]> : null)).catch(() => null),
      inRange ? null : fetch(`/api/tasks?from=${today}&to=${dateKey(addDays(new Date(), 1))}`).then((r) => (r.ok ? r.json() as Promise<CalendarTask[]> : null)).catch(() => null),
    ]);
    if (asked !== taskRequest.current) return; // a newer range was asked for meanwhile
    if (range) setTasks(range);
    if (inRange ? range : todays) setTodayList(((inRange ? range : todays) ?? []).filter((t) => taskDay(t) === today));
  }
  useEffect(() => { if (mounted) loadTasks(); }, [mounted, rangeStart.getTime(), rangeEnd.getTime()]);
  // The other modules' layers, the same way: the shown range, and today on its own for the agenda.
  async function loadExtras() {
    const asked = ++extraRequest.current;
    const today = dateKey(new Date()), inRange = today >= dateKey(rangeStart) && today < dateKey(rangeEnd);
    const get = (from: string, to: string) => fetch(`/api/calendar/layers?from=${from}&to=${to}`).then((r) => (r.ok ? r.json() as Promise<{ items: LayerItem[] }> : null)).then((d) => d?.items ?? null).catch(() => null);
    const [range, todays] = await Promise.all([get(dateKey(rangeStart), dateKey(rangeEnd)), inRange ? null : get(today, dateKey(addDays(new Date(), 1)))]);
    if (asked !== extraRequest.current) return; // a newer range was asked for meanwhile
    if (range) setExtras(range);
    const forToday = inRange ? range : todays;
    if (forToday) setTodayExtras(forToday.filter((i) => i.day <= today && (i.endDay ?? i.day) >= today));
  }
  useEffect(() => { if (mounted) loadExtras(); }, [mounted, rangeStart.getTime(), rangeEnd.getTime()]);
  // Added from the command palette (Ctrl+K): show it straight away. One listener, calling the latest loaders.
  const reload = useRef(() => {});
  reload.current = () => { loadTasks(); loadEvents(); loadExtras(); };
  useEffect(() => {
    const onAdded = () => reload.current();
    window.addEventListener("quickadd:created", onAdded);
    return () => window.removeEventListener("quickadd:created", onAdded);
  }, []);
  async function patchTask(task: CalendarTask, data: Partial<CalendarTask>) {
    const next = { ...task, ...data };
    const swap = (list: CalendarTask[]) => list.map((t) => (t.id === task.id ? next : t));
    setTasks(swap); setTodayList(swap);
    setOpenTask((open) => (open?.id === task.id ? next : open));
    const response = await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: task.id, ...data }) }).catch(() => null);
    if (!response?.ok) { setOpenTask((open) => (open?.id === task.id ? task : open)); loadTasks(); } // back to what's saved
  }
  const toggleTask = (task: CalendarTask) => patchTask(task, { completed: !task.completed });
  // The next day, at the same time of day.
  function laterTask(task: CalendarTask) {
    const day = nextDayKey(taskDay(task) ?? dateKey(new Date()), 1);
    patchTask(task, { dueDate: `${day}T00:00:00.000Z`, reminderAt: timeOnDay(task.reminderAt, day) });
    setOpenTask(null);
  }

  // Holidays per year: the shown range's years plus this year (for the "Upcoming" list).
  const years = [...new Set([rangeStart.getFullYear(), rangeEnd.getFullYear(), new Date().getFullYear()])];
  useEffect(() => {
    if (!mounted) return;
    years.filter((year) => !(year in holidays)).forEach(async (year) => {
      setHolidays((current) => ({ ...current, [year]: [] })); // mark as loading so it's fetched once
      const response = await fetch(`/api/holidays?year=${year}`).catch(() => null);
      const data = response?.ok ? await response.json() : { holidays: [], failed: ["US", "IN"] };
      setHolidays((current) => ({ ...current, [year]: data.holidays }));
      setFailed((current) => [...new Set([...current, ...data.failed])]);
    });
  }, [mounted, years.join()]);

  const shownHolidays = useMemo(() => Object.values(holidays).flat().filter((h) => layers[h.country] && (layers.observances || h.kind === "public")), [holidays, layers]);
  const shownEvents = layers.mine ? events : [];
  const taskLayer = useMemo(() => shownTasks(tasks, { on: layers.tasks, done: layers.tasksDone }), [tasks, layers.tasks, layers.tasksDone]);
  const taskDays = useMemo(() => tasksByDay(taskLayer), [taskLayer]);
  const extraDays = useMemo(() => itemsByDay(extras.filter((i) => layers[i.source]), dateKey(rangeStart), dateKey(rangeEnd)), [extras, layers, rangeStart.getTime(), rangeEnd.getTime()]);
  const taskColor = (t: CalendarTask) => lookOf("task-list", t.list, t.list).color;
  const marks = useMemo(() => new Set([...shownHolidays.map((h) => h.date), ...shownEvents.map((e) => dateKey(new Date(e.startsAt))), ...taskDays.keys(), ...extraDays.keys()]), [shownHolidays, shownEvents, taskDays, extraDays]);
  const todayKey = dateKey(new Date());
  const upcoming = shownHolidays.filter((h) => h.date >= todayKey && h.kind === "public").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  // Today's agenda for the laptop panel (today's events are loaded whenever today is in the shown range).
  const todayEvents = shownEvents.filter((e) => dateKey(new Date(e.startsAt)) === todayKey).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const todayHolidays = shownHolidays.filter((h) => h.date === todayKey);
  const todayTasks = tasksOn(shownTasks(todayList, { on: layers.tasks, done: layers.tasksDone }), todayKey);
  const todayItems = todayExtras.filter((i) => layers[i.source]);

  async function saveEvent(payload: Record<string, unknown>) {
    const response = await fetch(payload.id ? `/api/calendar/${payload.id}` : "/api/calendar", { method: payload.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (response.ok) { setForm(null); setOpenEvent(null); loadEvents(); }
  }
  async function deleteEvent() {
    if (!openEvent || !window.confirm(`Delete "${openEvent.title}"?`)) return;
    const response = await fetch(`/api/calendar/${openEvent.id}`, { method: "DELETE" });
    if (response.ok) { setOpenEvent(null); loadEvents(); }
  }

  if (!mounted) return null;
  const goTo = (date: Date) => { setAnchor(date); setMini(date); };
  const openDay = (day: Date) => { goTo(day); setView("day"); };
  const create = (start: Date) => setForm({ event: null, start });
  const title = view === "day"
    ? anchor.toLocaleDateString(dateLocale(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    : view === "month"
      ? anchor.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" })
      : new Intl.DateTimeFormat(dateLocale(), { month: "long", day: "numeric", year: "numeric" }).formatRange(days[0], days[days.length - 1]);
  const grid = { days, events: shownEvents, holidays: shownHolidays, tasks: taskDays, taskColor, extras: extraDays, onExtra: setOpenExtra, onEvent: setOpenEvent, onHoliday: setOpenHoliday, onTask: setOpenTask, onCreate: create, onDay: openDay };

  return (
    <div className="flex h-[100dvh] min-h-[640px] flex-col md:h-[calc(100dvh-120px)]">
      <PageHeader title="Calendar" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
      {/* Toolbar */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={() => goTo(new Date())} className="rounded-xl bg-surface px-4 py-2 text-sm font-semibold shadow-sm transition hover:text-accent">Today</button>
        <div className="flex overflow-hidden rounded-xl bg-surface shadow-sm">
          <button type="button" onClick={() => goTo(step(view, anchor, -1))} aria-label="Previous" className="px-2.5 py-2 transition hover:bg-surface-muted"><ChevronLeft size={17} /></button>
          <button type="button" onClick={() => goTo(step(view, anchor, 1))} aria-label="Next" className="border-l border-surface-muted px-2.5 py-2 transition hover:bg-surface-muted"><ChevronRight size={17} /></button>
        </div>
        <h2 className="min-w-0 text-lg font-bold tracking-tight sm:text-2xl">{title}</h2>
        <div className="flex-1" />
        <Segmented label="Calendar view" value={view} onChange={setView} options={VIEWS.map((v) => ({ value: v.value, label: v.label, className: v.value === "workweek" ? "max-sm:hidden" : undefined }))} />
      </header>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Panel at the right (laptops): today's agenda, two months, calendar layers, upcoming holidays */}
        <aside className="hidden min-h-0 space-y-5 overflow-y-auto rounded-card bg-surface p-4 shadow-card lg:order-last lg:block">
          <section aria-labelledby="today-agenda">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 id="today-agenda" className="text-base font-bold">{new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric" })}</h3>
              <span className="text-xs text-muted">Today · {todayEvents.length + todayHolidays.length + todayItems.length + todayTasks.length} items</span>
            </div>
            {todayEvents.length + todayHolidays.length + todayItems.length + todayTasks.length === 0 ? <p className="text-sm text-muted">Nothing today.</p> : (
              <ul className="space-y-2">
                {todayHolidays.map((h) => (
                  <li key={h.country + h.name}><button type="button" onClick={() => setOpenHoliday(h)} className="flex w-full items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2 text-left"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HOLIDAY_COLORS[h.country] }} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{h.name}</span><span className="block text-xs text-muted">All day · {COUNTRY_NAME[h.country]}</span></span></button></li>
                ))}
                {todayEvents.map((e) => (
                  <li key={e.id}><button type="button" onClick={() => setOpenEvent(e)} className="flex w-full items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2 text-left"><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{e.title}</span><span className="block truncate text-xs text-muted">{e.allDay ? "All day" : new Date(e.startsAt).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit", hour12: hour12() })}{e.location ? ` · ${e.location}` : ""}</span></span></button></li>
                ))}
                {todayItems.map((item) => (
                  <li key={item.id}><button type="button" onClick={() => setOpenExtra(item)} className="flex w-full items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2 text-left"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SOURCE_COLOR[item.source] }} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="block truncate text-xs text-muted">{SOURCE_LABEL[item.source]}{item.note ? ` · ${item.note}` : ""}</span></span></button></li>
                ))}
                {todayTasks.map((t) => {
                  const color = taskColor(t);
                  return (
                    <li key={`task-${t.id}`} className="flex w-full items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2">
                      <button type="button" onClick={() => toggleTask(t)} aria-label={t.completed ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
                        className="hit h-4 w-4 shrink-0 rounded-full border-2" style={{ borderColor: color, background: t.completed ? color : undefined }} />
                      <button type="button" onClick={() => setOpenTask(t)} className="min-w-0 flex-1 text-left">
                        <span className={`block truncate text-sm font-semibold ${t.completed ? "text-muted line-through" : ""}`}>{t.title}</span>
                        <span className="block truncate text-xs text-muted">{t.reminderAt ? `${taskTime(t)} · ` : ""}Task · {t.list}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <MiniMonth month={mini} range={[dateKey(days[0]), dateKey(days[days.length - 1])]} marks={marks} onPick={(d) => { setAnchor(d); if (view === "month") setMini(d); }}
            onPrev={() => setMini(new Date(mini.getFullYear(), mini.getMonth() - 1, 1))} onNext={() => setMini(new Date(mini.getFullYear(), mini.getMonth() + 1, 1))} />
          <MiniMonth month={new Date(mini.getFullYear(), mini.getMonth() + 1, 1)} range={[dateKey(days[0]), dateKey(days[days.length - 1])]} marks={marks} onPick={setAnchor} />

          <div className="border-t border-surface-muted pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">My calendars</p>
            <Layer checked={layers.mine} onChange={() => toggle("mine")} color="var(--accent)" label="Calendar" />
            <Layer checked={layers.tasks} onChange={() => toggle("tasks")} color="var(--accent)" label="To-Do tasks" />
            {layers.tasks && <div className="pl-6"><Layer checked={layers.tasksDone} onChange={() => toggle("tasksDone")} color="var(--accent)" label="Show finished tasks" muted /></div>}
            {LAYER_SOURCES.map((source) => <Layer key={source.key} checked={layers[source.key]} onChange={() => toggle(source.key)} color={source.color} label={source.label} />)}
            {(["US", "IN"] as HolidayCountry[]).map((c) => (
              <Layer key={c} checked={layers[c]} onChange={() => toggle(c)} color={HOLIDAY_COLORS[c]} label={`${COUNTRY_NAME[c]} holidays`} note={failed.includes(c) ? "Couldn't load (offline?)" : undefined} />
            ))}
            <Layer checked={layers.observances} onChange={() => toggle("observances")} color="var(--text)" label="Observances and state days" muted />
          </div>

          {upcoming.length > 0 && (
            <div className="border-t border-surface-muted pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Upcoming holidays</p>
              <ul className="space-y-1">
                {upcoming.map((h) => (
                  <li key={h.country + h.date + h.name}>
                    <button type="button" onClick={() => { openDay(new Date(`${h.date}T00:00`)); }} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition hover:bg-surface-muted">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: HOLIDAY_COLORS[h.country] }} />
                      <span className="min-w-0 flex-1 truncate font-medium">{h.name}</span>
                      <span className="shrink-0 text-gray-500">{new Date(`${h.date}T00:00`).toLocaleDateString(dateLocale(), { month: "short", day: "numeric" })}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[10px] leading-relaxed text-gray-400">Holidays: Nager.Date (US) and Google Calendar&apos;s public India holiday feed, refreshed daily.</p>
        </aside>

        <main className="min-h-0 overflow-hidden rounded-card bg-surface shadow-card">
          {view === "month" ? <MonthGrid month={anchor} {...grid} /> : <TimeGrid key={view} {...grid} />}
        </main>
      </div>
      </div>

      {openEvent && !form && (
        <Modal onClose={() => setOpenEvent(null)}>
          <EventDetail event={openEvent} onEdit={() => setForm({ event: openEvent, start: new Date(openEvent.startsAt) })} onDelete={deleteEvent} onClose={() => setOpenEvent(null)} />
        </Modal>
      )}
      {openExtra && (
        <Modal onClose={() => setOpenExtra(null)}>
          <LayerDetail item={openExtra} onClose={() => setOpenExtra(null)} />
        </Modal>
      )}
      {openTask && (
        <Modal onClose={() => setOpenTask(null)}>
          <TaskDetail task={openTask} color={taskColor(openTask)} onClose={() => setOpenTask(null)} onToggle={() => toggleTask(openTask)} onLater={() => laterTask(openTask)} />
        </Modal>
      )}
      {openHoliday && (
        <Modal onClose={() => setOpenHoliday(null)}>
          <div className="relative rounded-[28px] liquid-glass p-6">
            <button type="button" aria-label="Close" onClick={() => setOpenHoliday(null)} className="absolute right-4 top-4 rounded-full bg-surface-muted p-2 text-gray-500"><X size={16} /></button>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: HOLIDAY_COLORS[openHoliday.country] }}>
              {COUNTRY_NAME[openHoliday.country]} · {openHoliday.kind === "public" ? "Public holiday" : openHoliday.country === "US" ? "Some states" : "Observance"}
            </p>
            <h2 className="mt-3 pr-8 text-2xl font-bold">{openHoliday.name}</h2>
            <p className="mt-1 text-sm text-gray-500">{new Date(`${openHoliday.date}T00:00`).toLocaleDateString(dateLocale(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
          </div>
        </Modal>
      )}
      <Fab label="New event" spacer={false} onClick={() => { const start = new Date(anchor); start.setHours(new Date().getHours() + 1, 0, 0, 0); create(start); }} />
      {form && <EventForm event={form.event} start={form.start} onClose={() => setForm(null)} onSubmit={saveEvent} />}
    </div>
  );
}

function Layer({ checked, onChange, color, label, note, muted }: { checked: boolean; onChange: () => void; color: string; label: string; note?: string; muted?: boolean }) {
  return (
    <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1.5 text-sm transition hover:bg-surface-muted ${muted ? "text-gray-500" : ""}`}>
      <input type="checkbox" checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 shrink-0 rounded" style={{ accentColor: color }} />
      <span className="min-w-0"><span className="block">{label}</span>{note && <span className="block text-[11px] text-danger">{note}</span>}</span>
    </label>
  );
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => { const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [onClose]);
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-5 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
