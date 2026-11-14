"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, Reorder, useDragControls, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { CalendarDays, CalendarPlus, Check, GripVertical, ListPlus, Pencil, Plus, Sparkles, Star, Trash2, X } from "@/components/icons/lucide";
import { describeWhen, parseQuickAdd, ymd } from "@/lib/quickAdd";
import { dayLabel, daysBetween, localYmd, WHEN_GROUPS, whenGroup, type WhenGroup } from "@/lib/taskDates";
import { PlanDate } from "@/components/tasks/PlanDate";
import { TaskEditor, type Task, type TaskFields } from "@/components/tasks/TaskEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { LookBadge } from "@/components/ui/LookBadge";
import { reloadLooks, useLooks } from "@/lib/useLooks";
import { DEFAULT_LIST } from "@/lib/taskLists";
import { dateLocale } from "@/lib/displayState";

// To-Do, Apple Reminders × Notion: smart lists (Today, Scheduled, Important, All, Completed) and your own lists on the
// left; on the right, Notion-style tables grouped by when each task is due. Deadlines live here too (dated tasks).

type Smart = "today" | "scheduled" | "important" | "all" | "completed";
type Sel = { kind: "smart"; key: Smart } | { kind: "list"; name: string };
const SMART: { key: Smart; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "scheduled", label: "Scheduled" },
  { key: "important", label: "Important" },
  { key: "all", label: "All" },
  { key: "completed", label: "Completed" },
];
const GROUP_COLOR: Record<WhenGroup, string> = { overdue: "#e03e3e", today: "#d9730d", week: "#cb912f", month: "#2383e2", later: "#9f6b53", none: "#787774", done: "#448361" };
const dayOf = (t: Task) => (t.dueDate ? t.dueDate.slice(0, 10) : null); // stored as UTC midnight of the day

function statusOf(t: Task, today: string) {
  const day = dayOf(t);
  if (t.completed) return { label: "Done", bg: "#dbeddb", fg: "#1c3829", dot: "#448361" };
  if (!day) return { label: "No date", bg: "#e3e2e0", fg: "#32302c", dot: "#91918e" };
  const d = daysBetween(today, day);
  if (d < 0) return { label: "Overdue", bg: "#ffe2dd", fg: "#5d1715", dot: "#e03e3e" };
  if (d === 0) return { label: "Due today", bg: "#fadec9", fg: "#49290e", dot: "#d9730d" };
  if (d <= 7) return { label: "Due soon", bg: "#fdecc8", fg: "#402c1b", dot: "#cb912f" };
  return { label: "Scheduled", bg: "#d3e5ef", fg: "#183347", dot: "#2383e2" };
}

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
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => setShowDone(sel.kind === "smart" && sel.key === "completed"), [sel]);

  const open = tasks.filter((t) => !t.completed);
  const isDueByToday = (t: Task) => { const d = dayOf(t); return !!d && d <= today; };
  const smartFilter: Record<Smart, (t: Task) => boolean> = {
    today: (t) => !t.completed && isDueByToday(t), scheduled: (t) => !t.completed && !!dayOf(t), important: (t) => !t.completed && t.important,
    all: () => true, completed: (t) => t.completed,
  };
  const lists = useMemo(() => [...new Set([...savedLists, ...tasks.map((t) => t.list)])], [tasks, savedLists]);
  const inSel = (t: Task) => (sel.kind === "smart" ? smartFilter[sel.key](t) : t.list === sel.name);
  const shown = today ? tasks.filter(inSel) : [];
  const groups = WHEN_GROUPS.map((g) => ({ ...g, tasks: shown.filter((t) => whenGroup(dayOf(t), today, t.completed) === g.key) }))
    .map((g) => ({ ...g, tasks: g.key === "none" || g.key === "done" ? g.tasks : [...g.tasks].sort((a, b) => dayOf(a)!.localeCompare(dayOf(b)!) || Number(b.important) - Number(a.important)) }))
    .filter((g) => g.tasks.length);
  const title = sel.kind === "smart" ? SMART.find((s) => s.key === sel.key)!.label : sel.name;

  // Plain-English dates in the add bar ("pay rent by Oct 5 !"); a date picked from the menu wins.
  const parsed = useMemo(() => (newTitle.trim() ? parseQuickAdd(newTitle) : null), [newTitle]);
  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const typed = parsed?.date ? ymd(parsed.date) : null;
    // In Today and Scheduled a task without a date is due today, so it stays in view.
    const dueDate = pickedDate ?? typed ?? (sel.kind === "smart" && (sel.key === "today" || sel.key === "scheduled") ? today : null);
    const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: parsed?.title ?? newTitle, list: addTo ?? (sel.kind === "list" ? sel.name : DEFAULT_LIST), dueDate, important: (parsed?.important ?? false) || (sel.kind === "smart" && sel.key === "important") }) });
    if (!res.ok) return setToast("Couldn't add it.");
    const task: Task = await res.json();
    setTasks((cur) => [task, ...cur]);
    setNewTitle(""); setPickedDate(null);
  }
  async function patch(id: string, data: Partial<Task>) {
    setTasks((cur) => cur.map((t) => (t.id === id ? { ...t, ...data } : t)));
    const res = await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...data }) });
    if (!res.ok) { setToast("Couldn't save that change."); load(); }
  }
  const planTask = (id: string, day: string | null) => patch(id, { dueDate: day ? `${day}T00:00:00.000Z` : null });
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
      {/* The smart lists as tiles, the open one filled in the accent colour: a scrolling row on phones, one row of
          cards across the page on laptops (name at the left, count at the right). */}
      <div className="flex gap-2 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none] lg:grid lg:grid-cols-5 lg:gap-3 lg:overflow-visible lg:px-5 lg:pb-0 lg:pt-4">
        {SMART.map((s) => {
          const on = sel.kind === "smart" && sel.key === s.key;
          return (
            <button key={s.key} type="button" onClick={() => pick({ kind: "smart", key: s.key })} aria-pressed={on}
              className={`flex min-w-[92px] shrink-0 flex-col items-center gap-0.5 rounded-2xl px-3 py-2.5 shadow-card lg:min-w-0 lg:flex-row-reverse lg:items-center lg:justify-between lg:rounded-card lg:px-4 lg:py-4 ${on ? "bg-accent text-on-accent" : "bg-surface text-fg"}`}>
              <b className="text-xl tabular-nums lg:text-2xl">{today ? counts[s.key] : ""}</b>
              <span className="whitespace-nowrap text-[12.5px] font-semibold lg:text-sm">{s.label}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="w-full px-4 pb-2 pt-3 lg:w-72 lg:shrink-0 lg:pl-5 lg:pr-0 lg:pt-5">
        <p className="mb-1.5 mt-2 px-1 text-xs font-bold uppercase tracking-[0.06em] text-muted lg:mt-0">My lists</p>
        <nav className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card" aria-label="My lists">
          {lists.map((l) => {
            const on = sel.kind === "list" && sel.name === l;
            const sub = on ? "text-on-container" : "text-muted";
            return (
              <div key={l} className={`group flex items-center gap-1 border-line pl-2 pr-1 [&:not(:first-child)]:border-t ${on ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}>
                <LookBadge kind="task-list" lookKey={l} name={l} size={28} />
                {renaming?.from === l ? (
                  <form className="flex min-w-0 flex-1 gap-1 py-1.5" onSubmit={(e) => { e.preventDefault(); renameList(l, renaming.to); }}>
                    <input autoFocus value={renaming.to} onChange={(e) => setRenaming({ from: l, to: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setRenaming(null); }} aria-label={`New name for ${l}`} className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-base text-fg outline-none focus:border-accent lg:text-sm" />
                    <button type="submit" aria-label="Save the name" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-accent hover:bg-surface"><Check size={16} /></button>
                    <button type="button" aria-label="Cancel the rename" onClick={() => setRenaming(null)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${sub} hover:bg-surface`}><X size={15} /></button>
                  </form>
                ) : (
                  <button type="button" onClick={() => pick({ kind: "list", name: l })} aria-current={on || undefined}
                    className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5 text-left text-sm ${on ? "font-semibold" : ""}`}>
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
              <button type="button" aria-label="Cancel" onClick={() => setNewList(null)} className="hit grid w-8 place-items-center rounded-lg text-gray-500 hover:bg-surface"><X size={15} /></button>
            </form>
          )}
        </nav>
      </aside>

      <main className="w-full max-w-5xl flex-1 p-5 sm:p-8">
        <p className="text-sm font-medium text-gray-500" suppressHydrationWarning>{today ? new Date(`${today}T00:00:00`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" }) : ""}</p>
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <p className="mb-5 mt-1 text-sm text-gray-500">{shown.filter((t) => !t.completed).length} open · {shown.filter((t) => t.completed).length} done{sel.kind === "smart" && sel.key === "today" ? " · overdue tasks stay here until they're done" : ""}</p>

        <form onSubmit={addTask} className="mb-6 flex items-center gap-2 rounded-card bg-surface p-2 pl-4 shadow-card focus-within:ring-2 focus-within:ring-accent">
          <Plus className="shrink-0 text-accent" size={19} />
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={`New in ${title}: “Renew passport next Friday”, “pay rent by Oct 5 !”`} aria-label="Add a task" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-gray-400" />
          {pickedDate ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 py-1 pl-2.5 pr-1 text-xs font-semibold text-accent"><CalendarDays size={12} />{dayLabel(pickedDate, today)}
              <button type="button" aria-label="Clear the date" onClick={() => setPickedDate(null)} className="hit grid h-5 w-5 place-items-center rounded-full hover:bg-accent/20"><X size={12} /></button>
            </span>
          ) : parsed?.date && <span className="hidden shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent sm:flex" title={`Understood "${parsed.matched}"`}><Sparkles size={12} />{describeWhen(parsed)}{parsed.important ? " · !" : ""}</span>}
          <label className="hidden shrink-0 sm:block">
            <span className="sr-only">List for the new task</span>
            <select value={addTo ?? (sel.kind === "list" ? sel.name : DEFAULT_LIST)} onChange={(e) => setAddTo(e.target.value)} className="h-9 max-w-[140px] truncate rounded-full bg-surface-muted px-3 text-xs font-semibold text-fg">
              {lists.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          {today && <PlanDate value={pickedDate} today={today} onChange={setPickedDate} label="Plan a date for the new task" className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full text-gray-500 hover:bg-surface-muted hover:text-accent"><CalendarPlus size={18} /></PlanDate>}
          <button type="submit" disabled={!newTitle.trim()} className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-40">Add</button>
        </form>

        {loading || !today ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading…</p>
          : groups.length === 0 ? (
            <div className="rounded-card bg-surface p-12 text-center shadow-card">
              <Check className="mx-auto mb-2 text-accent" size={28} />
              <p className="text-sm font-medium">{sel.kind === "smart" && sel.key === "today" ? "Nothing due today" : sel.kind === "smart" && sel.key === "completed" ? "Nothing completed yet" : "Nothing here"}</p>
              <p className="mt-1 text-xs text-gray-500">Add one above. Give it a date with the calendar button or type it: “call Amma tomorrow”.</p>
            </div>
          ) : groups.map((g) => {
            const collapsed = g.key === "done" && !showDone;
            return (
              <section key={g.key} className="mb-6" aria-label={g.label}>
                <h3 className="mb-1 flex items-center gap-2 text-[15px] font-bold" style={{ color: GROUP_COLOR[g.key] }}>
                  {g.key === "done" ? <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={!collapsed} className="flex items-center gap-2">{g.label}<span className="text-xs font-medium text-gray-500">{g.tasks.length} · {collapsed ? "show" : "hide"}</span></button>
                    : <>{g.label}<span className="text-xs font-medium text-gray-500">{g.tasks.length}</span></>}
                </h3>
                {!collapsed && (
                  <div className="overflow-x-auto rounded-card bg-surface shadow-card">
                    <table className="w-full table-fixed border-collapse text-sm">
                      <thead><tr className="text-left text-xs text-gray-500 [&>th]:border-b [&>th]:border-surface-muted [&>th]:px-3 [&>th]:py-2 [&>th]:font-normal [&>th]:whitespace-nowrap">
                        <th className="w-[44%]">Name</th><th className="w-[19%]">Due</th><th className="w-[14%] max-md:hidden">List</th><th className="w-[14%] max-sm:hidden">Status</th><th className="w-[9%] text-right max-sm:hidden">Days left</th><th className="w-14"><span className="sr-only">Actions</span></th>
                      </tr></thead>
                      {g.key === "none" ? (
                        <Reorder.Group as="tbody" axis="y" values={g.tasks} onReorder={reorderUndated}>
                          {g.tasks.map((t) => <DraggableRow key={t.id} t={t} today={today} onPatch={patch} onPlan={planTask} onEdit={setEditing} onDelete={remove} onDrop={() => saveOrder(g.tasks)} />)}
                        </Reorder.Group>
                      ) : (
                        <tbody>{g.tasks.map((t) => <TaskRow key={t.id} t={t} today={today} onPatch={patch} onPlan={planTask} onEdit={setEditing} onDelete={remove} />)}</tbody>
                      )}
                    </table>
                  </div>
                )}
              </section>
            );
          })}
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
    <Reorder.Item as="tr" data-search-id={row.t.id} value={row.t} dragListener={false} dragControls={controls} onDragEnd={onDrop} className="group border-b border-surface-muted bg-surface last:border-b-0">
      <RowCells {...row} grip={<button type="button" aria-label={`Move "${row.t.title}"`} onPointerDown={(e) => controls.start(e)} className="hit -ml-1 cursor-grab touch-none text-gray-300 opacity-60 hover:text-gray-500 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><GripVertical size={15} /></button>} />
    </Reorder.Item>
  );
}

function TaskRow(row: RowProps) {
  return <tr data-search-id={row.t.id} className="group border-b border-surface-muted last:border-b-0 hover:bg-surface-muted/30"><RowCells {...row} /></tr>;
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
      <motion.span aria-hidden style={{ opacity: hint }} className={`absolute inset-y-0 left-0 flex items-center text-xs font-semibold ${done ? "text-muted" : "text-income"}`}>{done ? "Not done" : "Done"}</motion.span>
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

// One Notion-style row: done circle + name, due (click to change), list, status, days left, star, delete.
function RowCells({ t, today, onPatch, onPlan, onEdit, onDelete, grip }: RowProps) {
  const day = dayOf(t);
  const st = statusOf(t, today);
  const left = day ? daysBetween(today, day) : null;
  const lc = useLooks().lookOf("task-list", t.list).color;
  return (
    <>
      <td className="px-3 py-2">
        <SwipeToComplete done={t.completed} onSwipe={() => onPatch(t.id, { completed: !t.completed })}>
          {grip}
          <button type="button" aria-label={t.completed ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`} onClick={() => onPatch(t.id, { completed: !t.completed })}
            className={`hit grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-2 transition ${t.completed ? "border-accent bg-accent text-on-accent" : "border-muted/60 hover:border-accent"}`}>{t.completed && <Check size={11} strokeWidth={3} />}</button>
          <button type="button" onClick={() => onEdit(t)} className="min-w-0 text-left">
            <span className={`block truncate font-medium ${t.completed ? "text-gray-400 line-through" : ""}`}>{t.title}</span>
            {t.notes && <span className="block truncate text-xs text-gray-500">{t.notes}</span>}
          </button>
        </SwipeToComplete>
      </td>
      <td className="px-3 py-2">
        <PlanDate value={day} today={today} onChange={(d) => onPlan(t.id, d)} label={day ? `Change the date for "${t.title}"` : `Plan a date for "${t.title}"`}
          className={`hit -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[13px] hover:bg-surface-muted ${!day ? "text-gray-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-100" : st.label === "Overdue" ? "font-semibold text-red-700 dark:text-red-400" : ""}`}>
          {day ? dayLabel(day, today) : <><CalendarPlus size={13} />Add date</>}
        </PlanDate>
      </td>
      <td className="px-3 py-2 max-md:hidden"><span className="inline-block max-w-full truncate rounded px-1.5 py-0.5 text-xs font-medium" style={{ background: `color-mix(in oklab, ${lc} 16%, var(--surface))`, color: `color-mix(in oklab, ${lc} 75%, var(--text))` }}>{t.list}</span></td>
      <td className="px-3 py-2 max-sm:hidden"><span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-0.5 text-xs" style={{ background: st.bg, color: st.fg }}><i className="h-1.5 w-1.5 rounded-full" style={{ background: st.dot }} />{st.label}</span></td>
      <td className={`px-3 py-2 text-right tabular-nums max-sm:hidden ${left !== null && left < 0 && !t.completed ? "font-semibold text-red-700 dark:text-red-400" : left !== null && left <= 7 && !t.completed ? "font-semibold text-amber-700 dark:text-amber-400" : ""}`}>
        {t.completed || left === null ? <span className="text-gray-400">—</span> : left < 0 ? `${-left}d late` : left === 0 ? "today" : left}
      </td>
      <td className="px-2 py-2">
        <div className="flex items-center justify-end gap-1">
          <button type="button" aria-label={t.important ? `Unmark "${t.title}" important` : `Mark "${t.title}" important`} onClick={() => onPatch(t.id, { important: !t.important })} className={`hit ${t.important ? "text-amber-500" : "text-gray-300 hover:text-amber-500"}`}><Star size={15} fill={t.important ? "currentColor" : "none"} /></button>
          <button type="button" aria-label={`Delete "${t.title}"`} onClick={() => onDelete(t)} className="hit text-gray-300 opacity-0 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"><Trash2 size={14} /></button>
        </div>
      </td>
    </>
  );
}
