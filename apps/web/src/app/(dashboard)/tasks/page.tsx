"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, Reorder, useDragControls, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { CalendarDays, CalendarPlus, Check, GripVertical, ListPlus, Pencil, Plus, Sparkles, Star, Trash2, X } from "@/components/icons/lucide";
import { describeWhen, parseQuickAdd, ymd } from "@/lib/quickAdd";
import { addDays, dayLabel, daysBetween, localYmd, nextUp, timeOnDay, WHEN_GROUPS, weekDays, whenGroup } from "@/lib/taskDates";
import { PlanDate } from "@/components/tasks/PlanDate";
import { TaskEditor, type Task, type TaskFields } from "@/components/tasks/TaskEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { LookBadge } from "@/components/ui/LookBadge";
import { reloadLooks, useLooks } from "@/lib/useLooks";
import { DEFAULT_LIST } from "@/lib/taskLists";
import { dateLocale, hour12 } from "@/lib/displayState";
import { weekStart } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";

// To-Do, in Cashflow's shape: the smart views (Today, Scheduled, Important, All, Completed) as tab pills, four tinted
// tiles (due today, overdue, the rest of the week, done this week), then a summary of the open view with its progress,
// the task that's next up and the tasks in day cards grouped by when each is due; the week and your own lists sit at
// the right on laptops (above the tasks on phones). A task's time of day is its reminderAt (shown only; nothing fires yet).

type Smart = "today" | "scheduled" | "important" | "all" | "completed";
type Sel = { kind: "smart"; key: Smart } | { kind: "list"; name: string } | { kind: "day"; date: string };
const SMART: { key: Smart; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "scheduled", label: "Scheduled" },
  { key: "important", label: "Important" },
  { key: "all", label: "All" },
  { key: "completed", label: "Completed" },
];
const dayOf = (t: Task) => (t.dueDate ? t.dueDate.slice(0, 10) : null); // stored as UTC midnight of the day
const clockOf = (t: Task) => (t.reminderAt ? new Date(t.reminderAt).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit", hour12: hour12() }) : null);
// "Today 18:30", "Thu", "Tomorrow 10:00": a task's day and time as its row shows them.
const whenOf = (t: Task, today: string) => { const day = dayOf(t); return day ? [dayLabel(day, today), clockOf(t)].filter(Boolean).join(" ") : null; };

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState(""); // local calendar day, set after mount so server and browser markup agree
  const [sel, setSel] = useState<Sel>({ kind: "smart", key: "today" });
  const [newTitle, setNewTitle] = useState("");
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [savedLists, setSavedLists] = useState<string[]>([DEFAULT_LIST]); // GET /api/tasks/lists: saved even while empty
  const [newList, setNewList] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null); // the list a new task goes to; null = the open list
  const [toast, setToast] = useState("");
  const { firstDay, dateFormat } = useDisplay();

  const loadLists = useCallback(async () => {
    const res = await fetch("/api/tasks/lists");
    if (res.ok) setSavedLists(((await res.json()) as { lists: string[] }).lists);
  }, []);
  const load = useCallback(async () => {
    const res = await fetch("/api/tasks?view=all");
    if (res.ok) setTasks(await res.json());
    setLoading(false);
  }, []);
  useEffect(() => {
    setToday(localYmd());
    // ?view=scheduled (old Deadlines links) or ?list=Bills opens that view.
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view"), l = q.get("list");
    if (l) setSel({ kind: "list", name: l });
    else if (SMART.some((s) => s.key === v)) setSel({ kind: "smart", key: v as Smart });
    load();
    loadLists();
  }, [load, loadLists]);
  // Tasks added from the command palette (Ctrl+K) show up straight away.
  useEffect(() => { window.addEventListener("quickadd:created", load); return () => window.removeEventListener("quickadd:created", load); }, [load]);
  const [, setMinute] = useState(0); // re-render each minute: Next up moves on once a task's time has passed
  useEffect(() => { const t = setInterval(() => setMinute((m) => m + 1), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => setShowDone(sel.kind === "smart" && sel.key === "completed"), [sel]);

  const open = tasks.filter((t) => !t.completed);
  const isDueByToday = (t: Task) => { const d = dayOf(t); return !!d && d <= today; };
  const smartFilter: Record<Smart, (t: Task) => boolean> = {
    today: (t) => !t.completed && isDueByToday(t), scheduled: (t) => !t.completed && !!dayOf(t), important: (t) => !t.completed && t.important,
    all: () => true, completed: (t) => t.completed,
  };
  const lists = useMemo(() => [...new Set([...savedLists, ...tasks.map((t) => t.list)])], [tasks, savedLists]);
  const inSel = (t: Task) => (sel.kind === "smart" ? smartFilter[sel.key](t) : sel.kind === "list" ? t.list === sel.name : dayOf(t) === sel.date);
  const shown = today ? tasks.filter(inSel) : [];
  // Next up is shown in its own card, so its day card leaves it out.
  const next = today && !(sel.kind === "smart" && sel.key === "completed") ? nextUp(shown, today, Date.now()) : null;
  const time = (t: Task) => (t.reminderAt ? new Date(t.reminderAt).getTime() : Infinity);
  const groups = WHEN_GROUPS.map((g) => ({ ...g, tasks: shown.filter((t) => t.id !== next?.id && whenGroup(dayOf(t), today, t.completed) === g.key) }))
    .map((g) => ({ ...g, tasks: g.key === "none" || g.key === "done" ? g.tasks : [...g.tasks].sort((a, b) => dayOf(a)!.localeCompare(dayOf(b)!) || time(a) - time(b) || Number(b.important) - Number(a.important)) }))
    .filter((g) => g.tasks.length);
  const title = sel.kind === "smart" ? SMART.find((s) => s.key === sel.key)!.label : sel.kind === "list" ? sel.name : today ? dayLabel(sel.date, today) : "";
  const week = today ? weekDays(today, weekStart(firstDay, dateFormat)) : [];

  // The summary panel: how much of the open view is done. An open task counts where the view shows it; a finished one
  // where it would show if it were open, and for Today only when it was finished today (its last change).
  const doneToday = (t: Task) => !!t.updatedAt && localYmd(new Date(t.updatedAt)) === today;
  const inScope = (t: Task) => (!t.completed || sel.kind !== "smart" ? inSel(t)
    : sel.key !== "completed" && smartFilter[sel.key]({ ...t, completed: false }) && (sel.key !== "today" || doneToday(t)));
  const scope = today ? tasks.filter(inScope) : [];
  const left = scope.filter((t) => !t.completed);
  const doneCount = scope.length - left.length;
  const lateCount = left.filter((t) => { const d = dayOf(t); return !!d && d < today; }).length;
  const starCount = left.filter((t) => t.important).length;
  const leftText = !scope.length ? "Nothing here yet" : !left.length ? "All done"
    : sel.kind === "list" ? `${left.length} left in ${sel.name}` : sel.kind === "day" ? `${left.length} left ${{ 0: "today", 1: "tomorrow", [-1]: "yesterday" }[daysBetween(today, sel.date)] ?? `on ${title}`}`
    : ({ today: `${left.length} left today`, scheduled: `${left.length} planned`, important: `${left.length} important`, all: `${left.length} open`, completed: "" } as Record<Smart, string>)[sel.key];
  const subText = [lateCount && `${lateCount} overdue`, !(sel.kind === "smart" && sel.key === "important") && starCount && `${starCount} important`, `${doneCount} done`].filter(Boolean).join(" · ");

  // Plain-English dates in the add bar ("pay rent by Oct 5 !"); a date picked from the menu wins.
  const parsed = useMemo(() => (newTitle.trim() ? parseQuickAdd(newTitle) : null), [newTitle]);
  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const typed = parsed?.date ? ymd(parsed.date) : null;
    // In Today and Scheduled a task without a date is due today, so it stays in view.
    const dueDate = pickedDate ?? typed ?? (sel.kind === "day" ? sel.date : sel.kind === "smart" && (sel.key === "today" || sel.key === "scheduled") ? today : null);
    const reminderAt = parsed?.hasTime && parsed.date ? timeOnDay(parsed.date.toISOString(), dueDate) : null; // "… 4pm" keeps its time
    const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: parsed?.title ?? newTitle, list: addTo ?? (sel.kind === "list" ? sel.name : DEFAULT_LIST), dueDate, reminderAt, important: (parsed?.important ?? false) || (sel.kind === "smart" && sel.key === "important") }) });
    if (!res.ok) return setToast("Couldn't add it.");
    const task: Task = await res.json();
    setTasks((cur) => [task, ...cur]);
    setNewTitle(""); setPickedDate(null);
  }
  async function patch(id: string, data: Partial<Task>) {
    setTasks((cur) => cur.map((t) => (t.id === id ? { ...t, ...data, updatedAt: new Date().toISOString() } : t)));
    const res = await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...data }) });
    if (!res.ok) { setToast("Couldn't save that change."); load(); }
  }
  // A new day keeps the task's time of day.
  const planTask = (id: string, day: string | null) => patch(id, { dueDate: day ? `${day}T00:00:00.000Z` : null, reminderAt: timeOnDay(tasks.find((t) => t.id === id)?.reminderAt ?? null, day) });
  async function saveEdit(t: Task, f: TaskFields): Promise<string | null> {
    const res = await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, ...f }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error ?? "Couldn't save it.";
    setTasks((cur) => cur.map((x) => (x.id === t.id ? data : x)));
    setEditing(null);
    return null;
  }
  async function remove(t: Task) {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    const res = await fetch(`/api/tasks?id=${encodeURIComponent(t.id)}`, { method: "DELETE" });
    if (!res.ok) return setToast("Couldn't delete it.");
    setTasks((cur) => cur.filter((x) => x.id !== t.id));
    setEditing(null);
  }
  // Drag-and-drop only reorders tasks without a date; dated ones sort by date.
  function reorderUndated(next: Task[]) { setTasks((cur) => [...next, ...cur.filter((t) => !next.some((n) => n.id === t.id))]); }
  const saveOrder = (list: Task[]) => fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: list.map((t) => t.id) }) });

  const counts: Record<Smart, number> = { today: open.filter(isDueByToday).length, scheduled: open.filter((t) => !!dayOf(t)).length, important: open.filter((t) => t.important).length, all: open.length, completed: tasks.length - open.length };
  const pick = (next: Sel) => { setSel(next); setNewList(null); setRenaming(null); setAddTo(null); };
  // The tiles: this week runs from the display setting's first day.
  const weekEnd = week[week.length - 1] ?? today;
  const stats = today ? {
    dueToday: open.filter((t) => dayOf(t) === today).length,
    overdue: open.filter((t) => { const d = dayOf(t); return !!d && d < today; }).length,
    restOfWeek: open.filter((t) => { const d = dayOf(t); return !!d && d > today && d <= weekEnd; }).length,
    doneThisWeek: tasks.filter((t) => t.completed && !!t.updatedAt && localYmd(new Date(t.updatedAt)) >= (week[0] ?? today)).length,
  } : null;
  const TILES: { label: string; value: number | undefined; tint: string; to: Smart }[] = [
    { label: "Due today", value: stats?.dueToday, tint: "bg-tint-peach", to: "today" },
    { label: "Overdue", value: stats?.overdue, tint: "bg-tint-pink", to: "today" },
    { label: "Rest of the week", value: stats?.restOfWeek, tint: "bg-tint-lilac", to: "scheduled" },
    { label: "Done this week", value: stats?.doneThisWeek, tint: "bg-tint-mint", to: "completed" },
  ];

  // Lists (categories) are saved on their own (/api/tasks/lists): they stay while empty, and can be renamed or deleted.
  async function createList(raw: string) {
    const name = raw.trim();
    if (!name) return setNewList(null);
    const res = await fetch("/api/tasks/lists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setToast(data.error ?? "Couldn't add the list.");
    await loadLists();
    pick({ kind: "list", name: data.name });
  }
  async function renameList(from: string, raw: string) {
    const to = raw.trim();
    setRenaming(null);
    if (!to || to === from) return;
    const res = await fetch("/api/tasks/lists", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: from, newName: to }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setToast(data.error ?? "Couldn't rename the list.");
    setTasks((cur) => cur.map((t) => (t.list === from ? { ...t, list: data.name } : t)));
    setSel((s) => (s.kind === "list" && s.name === from ? { kind: "list", name: data.name } : s));
    await Promise.all([loadLists(), reloadLooks()]);
  }
  async function deleteList(name: string) {
    const count = tasks.filter((t) => t.list === name).length;
    if (!window.confirm(count ? `Delete the list "${name}"? Its ${count} task${count === 1 ? "" : "s"} move to ${DEFAULT_LIST}.` : `Delete the list "${name}"?`)) return;
    const res = await fetch(`/api/tasks/lists?name=${encodeURIComponent(name)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setToast(data.error ?? "Couldn't delete the list.");
    setTasks((cur) => cur.map((t) => (t.list === name ? { ...t, list: DEFAULT_LIST } : t)));
    setSel((s) => (s.kind === "list" && s.name === name ? { kind: "list", name: DEFAULT_LIST } : s));
    setToast(count ? `Deleted "${name}". Its tasks are in ${DEFAULT_LIST}.` : `Deleted "${name}".`);
    await Promise.all([loadLists(), reloadLooks()]);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader title="To-Do" />
      <div className="flex flex-col gap-3 px-4 pt-3 lg:px-5 lg:pt-4">
        <FilterPills<Smart | "none"> value={sel.kind === "smart" ? sel.key : "none"} onChange={(key) => key !== "none" && pick({ kind: "smart", key })}
          options={SMART.map((s) => ({ value: s.key, label: today ? `${s.label} · ${counts[s.key]}` : s.label }))} wrap />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {TILES.map((tile) => (
            <button key={tile.label} type="button" onClick={() => pick({ kind: "smart", key: tile.to })}
              className={`flex flex-col items-start gap-0.5 rounded-card px-4 py-3 text-start text-fg transition-transform active:scale-[0.98] motion-reduce:transition-none ${tile.tint}`}>
              <b className="text-2xl tabular-nums">{tile.value ?? ""}</b>
              <span className="text-[13px] font-semibold">{tile.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="w-full px-4 pb-2 pt-3 lg:order-last lg:w-72 lg:shrink-0 lg:ps-0 lg:pe-5 lg:pt-5">
        {week.length > 0 && (
          <section aria-label="This week" className="mb-4 rounded-card bg-surface p-3 shadow-card">
            <h2 className="mb-2 px-1 text-[13px] font-extrabold">This week</h2>
            <div className="grid grid-cols-7 gap-0.5">
              {week.map((d) => {
                const on = sel.kind === "day" && sel.date === d;
                const n = open.filter((t) => dayOf(t) === d).length;
                const label = new Date(`${d}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "short", timeZone: "UTC" });
                return (
                  <button key={d} type="button" onClick={() => pick({ kind: "day", date: d })} aria-pressed={on} title={`${dayLabel(d, today)}: ${n} open`}
                    className={`flex flex-col items-center gap-px rounded-xl py-1.5 ${on ? "bg-accent text-on-accent" : d === today ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}>
                    <span className="text-[10px] font-bold">{label}</span>
                    {/* Named by what it shows (WCAG 2.5.3), completed for screen readers: "Wed 2: 3 open". */}
                    <b className="text-sm"><span className="sr-only"> </span>{Number(d.slice(8))}<span className="sr-only">:</span></b>
                    <span className="text-[10px] font-bold tabular-nums">{n ? <>{n}<span className="sr-only"> open</span></> : <><span aria-hidden>·</span><span className="sr-only"> nothing open</span></>}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        <p className="mb-1.5 mt-2 px-1 text-xs font-bold uppercase tracking-[0.06em] text-muted lg:mt-0">My lists</p>
        <nav className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card" aria-label="My lists">
          {lists.map((l) => {
            const on = sel.kind === "list" && sel.name === l;
            const sub = on ? "text-on-container" : "text-muted";
            return (
              <div key={l} className={`group flex items-center gap-1 border-line ps-2 pe-1 [&:not(:first-child)]:border-t ${on ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}>
                <LookBadge kind="task-list" lookKey={l} name={l} size={28} />
                {renaming?.from === l ? (
                  <form className="flex min-w-0 flex-1 gap-1 py-1.5" onSubmit={(e) => { e.preventDefault(); renameList(l, renaming.to); }}>
                    <input autoFocus value={renaming.to} onChange={(e) => setRenaming({ from: l, to: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setRenaming(null); }} aria-label={`New name for ${l}`} className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-base text-fg outline-none focus:border-accent lg:text-sm" />
                    <button type="submit" aria-label="Save the name" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-accent hover:bg-surface"><Check size={16} /></button>
                    <button type="button" aria-label="Cancel the rename" onClick={() => setRenaming(null)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${sub} hover:bg-surface`}><X size={15} /></button>
                  </form>
                ) : (
                  <button type="button" onClick={() => pick({ kind: "list", name: l })} aria-current={on || undefined}
                    className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5 text-start text-sm ${on ? "font-semibold" : ""}`}>
                    <span className="flex-1 truncate" title={l}>{l}</span>
                    <span className={`text-xs tabular-nums ${sub}`}>{open.filter((t) => t.list === l).length}</span>
                  </button>
                )}
                {l !== DEFAULT_LIST && renaming?.from !== l && (
                  <span className={`flex shrink-0 focus-within:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100 ${on ? "" : "opacity-0"}`}>
                    <button type="button" onClick={() => setRenaming({ from: l, to: l })} aria-label={`Rename ${l}`} title="Rename" className={`grid h-9 w-9 place-items-center rounded-lg ${sub} hover:bg-surface hover:text-fg`}><Pencil size={14} /></button>
                    <button type="button" onClick={() => deleteList(l)} aria-label={`Delete ${l}`} title="Delete" className={`grid h-9 w-9 place-items-center rounded-lg ${sub} hover:bg-surface hover:text-danger`}><Trash2 size={14} /></button>
                  </span>
                )}
              </div>
            );
          })}
          {newList === null ? (
            <button type="button" onClick={() => setNewList("")} className="flex min-h-11 items-center gap-2 border-t border-line px-3 text-sm font-semibold text-accent hover:bg-surface-muted"><ListPlus size={16} />Add list</button>
          ) : (
            <form className="flex gap-1 border-t border-line p-1.5" onSubmit={(e) => { e.preventDefault(); createList(newList); }}>
              <input autoFocus value={newList} onChange={(e) => setNewList(e.target.value)} placeholder="List name" aria-label="New list name" className="min-w-0 flex-1 rounded-lg border border-surface-muted bg-surface px-2 py-1.5 text-base outline-none focus:border-accent lg:text-sm" />
              <button type="button" aria-label="Cancel" onClick={() => setNewList(null)} className="hit grid w-8 place-items-center rounded-lg text-muted hover:bg-surface"><X size={15} /></button>
            </form>
          )}
        </nav>
      </aside>

      <main className="w-full max-w-5xl flex-1 p-5 max-lg:pb-28 sm:p-8 lg:ps-5 lg:pt-5">
        {sel.kind === "smart" && sel.key === "completed" ? (
          <div className="mb-4">
            <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
            <p className="mt-1 text-sm text-muted">{shown.length} done</p>
          </div>
        ) : (
          <div className="mb-3.5 grid gap-3.5 lg:grid-cols-2">
            <section aria-label="Summary" className="flex items-center gap-4 rounded-card bg-container p-4 text-on-container sm:p-5">
              <ProgressRing done={doneCount} total={scope.length} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold" suppressHydrationWarning>{today ? new Date(`${today}T00:00:00`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" }) : ""}</p>
                <h2 className="truncate text-2xl font-extrabold tracking-tight" title={today ? leftText : undefined}>{today ? leftText : ""}</h2>
                <p className="mt-0.5 text-[13px] font-semibold">{today ? subText : ""}</p>
              </div>
            </section>
            <section aria-label="Next up" className="flex flex-col justify-center gap-2.5 rounded-card bg-surface p-4 shadow-card sm:px-5">
              {next ? (
                <>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted">Next up · {whenOf(next, today)}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <LookBadge kind="task-list" lookKey={next.list} name={next.list} size={44} />
                    <button type="button" onClick={() => setEditing(next)} className="min-w-[9rem] flex-1 text-start">
                      <span className="block truncate text-lg font-extrabold" title={next.title}>{next.title}</span>
                      <span className="block truncate text-[13px] text-muted">{next.list}{next.important ? " · important" : ""}</span>
                    </button>
                    <button type="button" onClick={() => planTask(next.id, addDays(dayOf(next)! > today ? dayOf(next)! : today, 1))} aria-label={`Move "${next.title}" a day later`} title={dayOf(next)! > today ? "Move a day later" : "Move to tomorrow"} className="ms-auto h-11 shrink-0 rounded-full border border-line px-3.5 text-[13px] font-bold hover:bg-surface-muted">Later</button>
                    <button type="button" onClick={() => patch(next.id, { completed: true })} aria-label={`Mark "${next.title}" done`} className="h-11 shrink-0 rounded-full bg-accent px-4 text-[13px] font-bold text-on-accent">Done</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted">Next up</p>
                  <p className="text-sm text-muted">{today ? "Nothing planned. Give a task a date, or a time (“gym 6:30pm”), and the next one shows here." : ""}</p>
                </>
              )}
            </section>
          </div>
        )}

        <form onSubmit={addTask} className="mb-5 flex items-center gap-2 rounded-card bg-surface p-2 ps-4 shadow-card focus-within:ring-2 focus-within:ring-accent">
          <Plus className="shrink-0 text-accent" size={19} />
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={`New in ${title}: “Call Amma tomorrow 10am !”`} aria-label="Add a task" className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-muted lg:text-sm" />
          {pickedDate ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 py-1 ps-2.5 pe-1 text-xs font-semibold text-accent"><CalendarDays size={12} />{dayLabel(pickedDate, today)}
              <button type="button" aria-label="Clear the date" onClick={() => setPickedDate(null)} className="hit grid h-5 w-5 place-items-center rounded-full hover:bg-accent/20"><X size={12} /></button>
            </span>
          ) : parsed?.date && <span className="hidden shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent sm:flex" title={`Understood "${parsed.matched}"`}><Sparkles size={12} />{describeWhen(parsed)}{parsed.important ? " · !" : ""}</span>}
          <label className="hidden shrink-0 sm:block">
            <span className="sr-only">List for the new task</span>
            <select value={addTo ?? (sel.kind === "list" ? sel.name : DEFAULT_LIST)} onChange={(e) => setAddTo(e.target.value)} className="h-9 max-w-[140px] truncate rounded-full bg-surface-muted px-3 text-xs font-semibold text-fg">
              {lists.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          {today && <PlanDate value={pickedDate} today={today} onChange={setPickedDate} label="Plan a date for the new task" className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-accent"><CalendarPlus size={18} /></PlanDate>}
          <button type="submit" disabled={!newTitle.trim()} className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-40">Add</button>
        </form>

        {loading || !today ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading…</p>
          : groups.length === 0 ? (
            <div className="rounded-card bg-surface p-12 text-center shadow-card">
              <Check className="mx-auto mb-2 text-accent" size={28} />
              <p className="text-sm font-medium">{next ? "That's the only one" : sel.kind === "smart" && sel.key === "today" ? "Nothing due today" : sel.kind === "smart" && sel.key === "completed" ? "Nothing completed yet" : "Nothing here"}</p>
              <p className="mt-1 text-xs text-muted">Add one above. Give it a date with the calendar button or type it: “call Amma tomorrow 10am”.</p>
            </div>
          ) : (
            <div className="grid items-start gap-3.5 lg:grid-cols-2">
              {groups.map((g) => {
                const collapsed = g.key === "done" && !showDone;
                const head = g.key === "overdue" ? "text-expense" : g.key === "done" ? "text-muted" : "text-fg";
                return (
                  <section key={g.key} aria-label={g.label} className="rounded-card bg-surface px-4 pb-1.5 pt-1 shadow-card">
                    <h3 className={`my-2 flex items-center gap-1.5 text-sm font-extrabold ${head}`}>
                      {g.key === "done" ? <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={!collapsed} className="flex items-center gap-1.5">{g.label}<span className="font-semibold text-muted">· {g.tasks.length} · {collapsed ? "show" : "hide"}</span></button>
                        : <>{g.label}<span className="font-semibold text-muted">· {g.tasks.length}</span></>}
                    </h3>
                    {!collapsed && (g.key === "none" ? (
                      <Reorder.Group as="ul" axis="y" values={g.tasks} onReorder={reorderUndated}>
                        {g.tasks.map((t) => <DraggableRow key={t.id} t={t} today={today} onPatch={patch} onPlan={planTask} onEdit={setEditing} onDelete={remove} onDrop={() => saveOrder(g.tasks)} />)}
                      </Reorder.Group>
                    ) : (
                      <ul>{g.tasks.map((t) => <TaskRow key={t.id} t={t} today={today} onPatch={patch} onPlan={planTask} onEdit={setEditing} onDelete={remove} />)}</ul>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
      </main>
      </div>

      {editing && <TaskEditor key={editing.id} task={editing} lists={lists} onSave={(f) => saveEdit(editing, f)} onDelete={() => remove(editing)} onClose={() => setEditing(null)} />}
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-4 py-2.5 text-sm">{toast}</div>}
    </div>
  );
}

type RowProps = { t: Task; today: string; onPatch: (id: string, data: Partial<Task>) => void; onPlan: (id: string, day: string | null) => void; onEdit: (t: Task) => void; onDelete: (t: Task) => void; grip?: React.ReactNode };

function DraggableRow({ onDrop, ...row }: RowProps & { onDrop: () => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item as="li" data-search-id={row.t.id} value={row.t} dragListener={false} dragControls={controls} onDragEnd={onDrop} className="group border-t border-line bg-surface">
      <RowCells {...row} grip={<button type="button" aria-label={`Move "${row.t.title}"`} onPointerDown={(e) => controls.start(e)} className="hit -ms-1 cursor-grab touch-none text-muted opacity-60 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><GripVertical size={15} /></button>} />
    </Reorder.Item>
  );
}

function TaskRow(row: RowProps) {
  return <li data-search-id={row.t.id} className="group border-t border-line"><RowCells {...row} /></li>;
}

// The tasks' progress in the open view, as a ring ("2/8").
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <svg width="72" height="72" viewBox="0 0 84 84" role="img" aria-label={`${done} of ${total} done`} className="shrink-0">
      <circle cx="42" cy="42" r={r} fill="none" strokeWidth="10" className="stroke-current opacity-20" />
      {done > 0 && <circle cx="42" cy="42" r={r} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-accent" strokeDasharray={`${total ? (done / total) * c : 0} ${c}`} transform="rotate(-90 42 42)" />}
      <text x="42" y="48" textAnchor="middle" className="fill-current text-[18px] font-extrabold">{total > 99 ? `${Math.round((done / total) * 100)}%` : `${done}/${total}`}</text>
    </svg>
  );
}

// Swipe a task right with a finger to mark it done (or not done again), as in the phone app. Only touch starts it, so a
// mouse still clicks and selects; the browser keeps vertical scrolling (touch-action: pan-y).
const SWIPE_DONE = 80; // px
function SwipeToComplete({ done, onSwipe, children }: { done: boolean; onSwipe: () => void; children: React.ReactNode }) {
  const controls = useDragControls();
  const x = useMotionValue(0);
  const hint = useTransform(x, [0, SWIPE_DONE], [0, 1]); // the label behind fades in as the row slides
  const onDragEnd = (_: unknown, info: PanInfo) => { if (info.offset.x > SWIPE_DONE) onSwipe(); };
  return (
    <div className="relative overflow-hidden">
      <motion.span aria-hidden style={{ opacity: hint }} className={`absolute inset-y-0 start-0 flex items-center text-xs font-semibold ${done ? "text-muted" : "text-income"}`}>{done ? "Not done" : "Done"}</motion.span>
      <motion.div
        style={{ x }}
        drag="x"
        dragListener={false}
        dragControls={controls}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.5 }}
        dragSnapToOrigin
        onDragEnd={onDragEnd}
        onPointerDown={(e) => { if (e.pointerType === "touch") controls.start(e); }}
        className="relative flex touch-pan-y items-center gap-2.5"
      >
        {children}
      </motion.div>
    </div>
  );
}

// One task in a day card: done circle, name (opens the editor), its list and when (click to change), star, delete.
function RowCells({ t, today, onPatch, onPlan, onEdit, onDelete, grip }: RowProps) {
  const day = dayOf(t);
  const late = !!day && !t.completed && daysBetween(today, day) < 0;
  const lc = useLooks().lookOf("task-list", t.list).color;
  return (
    <div className="flex min-h-[52px] items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <SwipeToComplete done={t.completed} onSwipe={() => onPatch(t.id, { completed: !t.completed })}>
          {grip}
          <button type="button" aria-label={t.completed ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`} onClick={() => onPatch(t.id, { completed: !t.completed })}
            className={`hit grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 transition ${t.completed ? "border-accent bg-accent text-on-accent" : "border-muted/60 hover:border-accent"}`}>{t.completed && <Check size={12} strokeWidth={3} />}</button>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={() => onEdit(t)} className="block max-w-full text-start">
              <span className={`block truncate text-sm font-bold ${t.completed ? "text-muted line-through" : ""}`} title={t.title}>{t.title}</span>
            </button>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="max-w-[45%] shrink-0 truncate rounded-full px-2 py-px text-[11px] font-bold" style={{ background: `color-mix(in oklab, ${lc} 16%, var(--surface))`, color: `color-mix(in oklab, ${lc} 75%, var(--text))` }}>{t.list}</span>
              <PlanDate value={day} today={today} onChange={(d) => onPlan(t.id, d)} label={day ? `Change the date for "${t.title}"` : `Plan a date for "${t.title}"`}
                className={`hit inline-flex shrink-0 items-center gap-1 rounded-md px-1 text-xs hover:bg-surface-muted ${!day ? "text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-100" : late ? "font-bold text-expense" : "text-muted"}`}>
                {day ? whenOf(t, today) : <><CalendarPlus size={12} />Add date</>}
              </PlanDate>
              {t.notes && <span className="min-w-0 truncate text-xs text-muted">{t.notes}</span>}
            </div>
          </div>
        </SwipeToComplete>
      </div>
      <button type="button" aria-label={t.important ? `Unmark "${t.title}" important` : `Mark "${t.title}" important`} onClick={() => onPatch(t.id, { important: !t.important })} className={`hit shrink-0 ${t.important ? "text-warning" : "text-muted opacity-40 hover:text-warning hover:opacity-100"}`}><Star size={15} fill={t.important ? "currentColor" : "none"} /></button>
      <button type="button" aria-label={`Delete "${t.title}"`} onClick={() => onDelete(t)} className="hit shrink-0 text-muted opacity-0 hover:text-expense focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><Trash2 size={14} /></button>
    </div>
  );
}
