"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal, X } from "@/components/icons/lucide";
import { EventDetail } from "@/components/calendar/EventDetail";
import { EventForm } from "@/components/calendar/EventForm";
import { MonthGrid } from "@/components/calendar/MonthGrid";
import { TimeGrid } from "@/components/calendar/TimeGrid";
import { TaskDetail } from "@/components/calendar/TaskChip";
import { LayerDetail } from "@/components/calendar/LayerChip";
import { DayPanel, ListView } from "@/components/calendar/DayPanel";
import { CalendarsSheet, type CalendarToggle } from "@/components/calendar/CalendarsSheet";
import { SyncSheet } from "@/components/calendar/SyncSheet";
import { DEFAULT_LAYERS, itemsByDay, LAYER_SOURCES, readLayers, writeLayers, type CalendarLayers as Layers, type LayerItem } from "@/lib/calendarLayers";
import { dayItems, HEAT_TINT, plural, type DayItem } from "@/lib/calendarDay";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Fab } from "@/components/ui/Fab";
import { useDisplay } from "@/components/DisplayProvider";
import { daysIntoWeek, weekStart } from "@/lib/display";
import { COUNTRY_NAME, HOLIDAY_COLORS, addDays, dateKey, startOfDay, tint, type CalendarEvent, type Holiday, type HolidayCountry } from "@/lib/calendar";
import { dateLocale } from "@/lib/displayState";
import { shownTasks, taskDay, tasksByDay, type CalendarTask } from "@/lib/calendarTasks";
import { addDays as nextDayKey, timeOnDay } from "@/lib/taskDates";
import { useLooks } from "@/lib/useLooks";

type View = "day" | "workweek" | "week" | "month" | "list";
const VIEWS: { value: View; label: string }[] = [{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "workweek", label: "Work week" }, { value: "day", label: "Day" }, { value: "list", label: "List" }];
// Which layers show: lib/calendarLayers.ts (saved per device, also changed from Settings › Modules).
const LIST_DAYS = 28;

// Weeks start on Settings > Preferences > First day of the week; the work week is always Monday to Friday.
function visibleDays(view: View, anchor: Date, start: number) {
  const day = startOfDay(anchor);
  if (view === "day") return [day];
  if (view === "list") return Array.from({ length: LIST_DAYS }, (_, i) => addDays(day, i));
  if (view === "month") { const first = new Date(day.getFullYear(), day.getMonth(), 1); return Array.from({ length: 42 }, (_, i) => addDays(first, i - daysIntoWeek(first, start))); }
  if (view === "week") { const first = addDays(day, -daysIntoWeek(day, start)); return Array.from({ length: 7 }, (_, i) => addDays(first, i)); }
  const monday = addDays(day, -daysIntoWeek(day, 1));
  return Array.from({ length: 5 }, (_, i) => addDays(monday, i));
}
const parseKey = (key: string) => new Date(`${key}T00:00`);

export default function CalendarPage() {
  const [mounted, setMounted] = useState(false);
  const [anchor, setAnchor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [view, setView] = useState<View>("month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [holidays, setHolidays] = useState<Record<number, Holiday[]>>({});
  const [failed, setFailed] = useState<string[]>([]);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null);
  const [openHoliday, setOpenHoliday] = useState<Holiday | null>(null);
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const taskRequest = useRef(0);
  const [extras, setExtras] = useState<LayerItem[]>([]); // the shown days' bills, renewals, trips, ID expiry
  const [openExtra, setOpenExtra] = useState<LayerItem | null>(null);
  const extraRequest = useRef(0);
  const [openTask, setOpenTask] = useState<CalendarTask | null>(null);
  const [sheet, setSheet] = useState<"calendars" | "sync" | null>(null);
  const { lookOf } = useLooks();
  const [form, setForm] = useState<{ event: CalendarEvent | null; start: Date } | null>(null);

  // Today's date and the locale differ between server and browser, so everything renders after mount.
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const at = new Date(params.get("at") ?? "");
    if (!Number.isNaN(at.getTime())) { setAnchor(at); setSelected(dateKey(at)); }
    wanted.current = params.get("open");
    setLayers(readLayers());
  }, []);
  function toggle(key: keyof Layers) {
    setLayers((current) => { const next = { ...current, [key]: !current[key] }; writeLayers(next); return next; });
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
    const range = await fetch(`/api/tasks?from=${dateKey(rangeStart)}&to=${dateKey(rangeEnd)}`).then((r) => (r.ok ? r.json() as Promise<CalendarTask[]> : null)).catch(() => null);
    if (asked !== taskRequest.current) return; // a newer range was asked for meanwhile
    if (range) setTasks(range);
  }
  useEffect(() => { if (mounted) loadTasks(); }, [mounted, rangeStart.getTime(), rangeEnd.getTime()]);
  // The other modules' layers, the same way.
  async function loadExtras() {
    const asked = ++extraRequest.current;
    const range = await fetch(`/api/calendar/layers?from=${dateKey(rangeStart)}&to=${dateKey(rangeEnd)}`).then((r) => (r.ok ? r.json() as Promise<{ items: LayerItem[] }> : null)).then((d) => d?.items ?? null).catch(() => null);
    if (asked !== extraRequest.current) return; // a newer range was asked for meanwhile
    if (range) setExtras(range);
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
    setTasks((list) => list.map((t) => (t.id === task.id ? next : t)));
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

  // Holidays per year: the shown range's years plus this year (for the "Upcoming holidays" list).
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
  const shownEvents = useMemo(() => (layers.mine ? events : []), [layers.mine, events]);
  const taskLayer = useMemo(() => shownTasks(tasks, { on: layers.tasks, done: layers.tasksDone }), [tasks, layers.tasks, layers.tasksDone]);
  const taskDays = useMemo(() => tasksByDay(taskLayer), [taskLayer]);
  const extraDays = useMemo(() => itemsByDay(extras.filter((i) => layers[i.source]), dateKey(rangeStart), dateKey(rangeEnd)), [extras, layers, rangeStart.getTime(), rangeEnd.getTime()]);
  const taskColor = (t: CalendarTask) => lookOf("task-list", t.list, t.list).color;
  const todayKey = dateKey(new Date());
  // Every shown day's items, worked out once per change: the grid, the day panel and List all read from it.
  const itemsByKey = useMemo(() => {
    const sources = { events: shownEvents, holidays: shownHolidays, extras: extraDays, tasks: taskDays };
    return new Map(days.map((d) => [dateKey(d), dayItems(dateKey(d), sources, taskColor, todayKey)]));
  }, [days, shownEvents, shownHolidays, extraDays, taskDays, lookOf, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const itemsOf = (key: string) => itemsByKey.get(key) ?? [];
  // The panel's day: the picked one, or, when it isn't shown (a weekend in Work week), the nearest shown day.
  const panelKey = itemsByKey.has(selected) ? selected : selected < dateKey(days[0]) ? dateKey(days[0]) : dateKey(days[days.length - 1]);
  const upcoming = shownHolidays.filter((h) => h.date >= todayKey && h.kind === "public").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);

  async function saveEvent(payload: Record<string, unknown>) {
    const response = await fetch(payload.id ? `/api/calendar/${payload.id}` : "/api/calendar", { method: payload.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (response.ok) { setForm(null); setOpenEvent(null); loadEvents(); }
  }
  // A drag or an edge pulled on the week or day grid. The route rewrites every field, so the whole event goes back
  // with only its times changed. Resolves to null once saved and the range reloaded, or to why it wasn't saved.
  async function moveEvent(event: CalendarEvent, startsAt: string, endsAt: string | null) {
    const response = await fetch(`/api/calendar/${event.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...event, startsAt, endsAt }) }).catch(() => null);
    if (!response) return "the site couldn't be reached.";
    if (!response.ok) { const body = await response.json().catch(() => null); return `${body?.error ?? `the site answered ${response.status}`}.`; }
    setEvents((list) => list.map((e) => (e.id === event.id ? { ...e, startsAt, endsAt } : e))); // kept even if the reload fails
    await loadEvents();
    return null;
  }
  async function deleteEvent() {
    if (!openEvent || !window.confirm(`Delete "${openEvent.title}"?`)) return;
    const response = await fetch(`/api/calendar/${openEvent.id}`, { method: "DELETE" });
    if (response.ok) { setOpenEvent(null); loadEvents(); }
  }

  if (!mounted) return null;
  const goTo = (date: Date) => { setAnchor(date); setSelected(dateKey(date)); };
  const openDay = (day: Date) => { goTo(day); setView("day"); };
  const create = (startAt: Date) => setForm({ event: null, start: startAt });
  const addOn = (day: Date) => { const at = new Date(day); at.setHours(9, 0, 0, 0); create(at); };
  const changeView = (next: View) => { setAnchor(parseKey(selected)); setView(next); };
  function step(dir: 1 | -1) {
    if (view === "month") {
      const first = new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1), now = new Date();
      setAnchor(first);
      setSelected(dateKey(first.getFullYear() === now.getFullYear() && first.getMonth() === now.getMonth() ? now : first));
      return;
    }
    goTo(addDays(view === "day" ? anchor : parseKey(selected), view === "day" ? dir : view === "list" ? LIST_DAYS * dir : 7 * dir));
  }
  const open = (item: DayItem) => {
    if (item.event) setOpenEvent(item.event);
    else if (item.layer) setOpenExtra(item.layer);
    else if (item.task) setOpenTask(item.task);
    else if (item.holiday) setOpenHoliday(item.holiday);
  };
  const title = view === "day"
    ? anchor.toLocaleDateString(dateLocale(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    : view === "month"
      ? anchor.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" })
      : new Intl.DateTimeFormat(dateLocale(), { month: "long", day: "numeric", year: "numeric" }).formatRange(days[0], days[days.length - 1]);
  const grid = { days, events: shownEvents, holidays: shownHolidays, tasks: taskDays, taskColor, extras: extraDays, onExtra: setOpenExtra, onEvent: setOpenEvent, onHoliday: setOpenHoliday, onTask: setOpenTask, onCreate: create, onDay: openDay, onMove: moveEvent };

  // The summary over the month (its own days) or the shown range.
  const counted = view === "month" ? days.filter((d) => d.getMonth() === anchor.getMonth()) : days;
  const all = counted.flatMap((d) => itemsOf(dateKey(d)));
  const where = view === "month" ? `in ${anchor.toLocaleDateString(dateLocale(), { month: "long" })}` : view === "day" ? "on this day" : view === "list" ? "in these four weeks" : "this week";
  const summary = all.length
    ? <><b className="text-fg">{plural(all.length, "date")}</b> {where}.{view === "month" ? " The stronger a day's colour, the more it holds." : ""}</>
    : <>Nothing {where}. Add an event with +, or switch on more calendars.</>;

  // My calendars, in the Calendars sheet.
  const holidaysOn = layers.US || layers.IN;
  const calendarGroups: { title: string; items: CalendarToggle[] }[] = [
    { title: "Yours", items: [
      { key: "mine", label: "Calendar", color: "var(--accent)", on: layers.mine },
      { key: "tasks", label: "To-Do tasks", color: "var(--accent)", on: layers.tasks },
      ...(layers.tasks ? [{ key: "tasksDone", label: "Show finished tasks", color: "var(--accent)", on: layers.tasksDone, sub: true, muted: true }] : []),
    ] },
    { title: "From your modules", items: LAYER_SOURCES.map((s) => ({ key: s.key, label: s.label, color: s.color, on: layers[s.key] })) },
    { title: "Holidays", items: [
      ...(["US", "IN"] as HolidayCountry[]).map((c) => ({ key: c, label: `${COUNTRY_NAME[c]} holidays`, color: HOLIDAY_COLORS[c], on: layers[c], note: failed.includes(c) ? "Couldn't load (offline?)" : undefined })),
      { key: "observances", label: "Observances and state days", color: "var(--text)", on: layers.observances, muted: true, disabled: !holidaysOn },
    ] },
  ];
  const mainToggles = calendarGroups.flatMap((g) => g.items).filter((t) => !t.sub && !t.muted);
  const onCount = mainToggles.filter((t) => t.on).length;

  return (
    <div className="pb-24">
      <PageHeader title="Calendar" actions={
        <button type="button" onClick={() => setSheet("sync")} aria-label="Sync to Google Calendar"
          className="hit flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm font-semibold sm:px-4 hover:bg-surface-muted">
          <RefreshCw size={16} aria-hidden /><span className="max-sm:hidden">Sync to Google Calendar</span>
        </button>
      } />
      <div className="flex flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted">{summary}</p>
          <Segmented label="Calendar view" value={view} onChange={changeView} options={VIEWS.map((v) => ({ value: v.value, label: v.label, className: v.value === "workweek" ? "max-sm:hidden" : undefined }))} />
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <main className="min-w-0 rounded-card bg-surface p-3 shadow-card sm:p-5">
            <header className="mb-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => step(-1)} aria-label="Previous" className="hit grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-surface-muted"><ChevronLeft size={17} /></button>
              <h2 className="min-w-0 text-lg font-bold sm:text-xl">{title}</h2>
              <button type="button" onClick={() => step(1)} aria-label="Next" className="hit grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-surface-muted"><ChevronRight size={17} /></button>
              <button type="button" onClick={() => goTo(new Date())} className="hit h-9 rounded-full bg-surface-muted px-3.5 text-xs font-semibold hover:text-accent">Today</button>
              <div className="ml-auto flex items-center gap-3">
                {view === "month" && (
                  <span aria-hidden className="flex items-center gap-1 text-xs text-muted max-md:hidden">
                    Fewer{HEAT_TINT.map((t) => <span key={t} className={`h-3 w-4 rounded ${t ? "" : "border border-line bg-surface"}`} style={t ? { background: tint("var(--accent)", t) } : undefined} />)}More
                  </span>
                )}
                <button type="button" onClick={() => setSheet("calendars")} className="hit flex h-9 items-center gap-2 rounded-full border border-line pl-3 pr-1.5 text-sm font-semibold hover:bg-surface-muted">
                  <SlidersHorizontal size={15} aria-hidden />Calendars
                  <span className="rounded-full bg-container px-2 py-0.5 text-xs font-bold tabular-nums text-on-container">{onCount} of {mainToggles.length}</span>
                </button>
              </div>
            </header>
            {view === "month" ? (
              <MonthGrid month={anchor} days={days} itemsOf={itemsOf} selected={selected} onSelect={setSelected} />
            ) : view === "list" ? (
              <ListView days={days} itemsOf={itemsOf} today={todayKey} onOpen={open} onToggleTask={toggleTask} />
            ) : (
              <div className="h-[min(720px,70dvh)] overflow-hidden"><TimeGrid key={view} {...grid} /></div>
            )}
          </main>

          <aside className="flex min-w-0 flex-col gap-4" aria-label="The picked day">
            <DayPanel key={panelKey} day={parseKey(panelKey)} items={itemsOf(panelKey)} today={todayKey} onOpen={open} onToggleTask={toggleTask} onAdd={addOn} />
            {upcoming.length > 0 && (
              <section aria-labelledby="upcoming-holidays" className="rounded-card bg-surface p-5 shadow-card">
                <h2 id="upcoming-holidays" className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Upcoming holidays</h2>
                <ul>
                  {upcoming.map((h) => (
                    <li key={h.country + h.date + h.name}>
                      <button type="button" onClick={() => openDay(parseKey(h.date))} className="flex min-h-9 w-full items-center gap-2.5 rounded-lg text-left text-sm hover:bg-surface-muted">
                        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: HOLIDAY_COLORS[h.country] }} />
                        <span className="min-w-0 flex-1 truncate font-medium" title={h.name}>{h.name}</span>
                        <span className="shrink-0 text-xs text-muted">{parseKey(h.date).toLocaleDateString(dateLocale(), { month: "short", day: "numeric" })}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">Holidays: Nager.Date (US) and Google Calendar&apos;s public India holiday feed, refreshed daily.</p>
              </section>
            )}
          </aside>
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
            <button type="button" aria-label="Close" onClick={() => setOpenHoliday(null)} className="absolute right-4 top-4 rounded-full bg-surface-muted p-2 text-muted"><X size={16} /></button>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: HOLIDAY_COLORS[openHoliday.country] }}>
              {COUNTRY_NAME[openHoliday.country]} · {openHoliday.kind === "public" ? "Public holiday" : openHoliday.country === "US" ? "Some states" : "Observance"}
            </p>
            <h2 className="mt-3 pr-8 text-2xl font-bold">{openHoliday.name}</h2>
            <p className="mt-1 text-sm text-muted">{new Date(`${openHoliday.date}T00:00`).toLocaleDateString(dateLocale(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
          </div>
        </Modal>
      )}
      {sheet === "calendars" && <CalendarsSheet groups={calendarGroups} onToggle={(key) => toggle(key as keyof Layers)} onClose={() => setSheet(null)} />}
      {sheet === "sync" && <SyncSheet onClose={() => setSheet(null)} />}
      <Fab label="New event" spacer={false} onClick={() => { const at = parseKey(selected); at.setHours(new Date().getHours() + 1, 0, 0, 0); create(at); }} />
      {form && <EventForm event={form.event} start={form.start} onClose={() => setForm(null)} onSubmit={saveEvent} />}
    </div>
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
