"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, Reorder, useDragControls } from "framer-motion";
import { CalendarDays, Check, ChevronDown, Flag, GripVertical, ListTodo, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import { describeWhen, parseQuickAdd, ymd } from "@/lib/quickAdd";
import { IconChip } from "@/components/ui/IconChip";
import { LinearCycleProgress } from "@/components/tasks/LinearCycleProgress";

type Task = {
  id: string;
  title: string;
  notes: string | null;
  list: string;
  dueDate: string | null;
  completed: boolean;
  important: boolean;
};

type View = "my-day" | "important" | "planned" | "all";

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<View>("my-day");
  const [list, setList] = useState("Tasks");
  const [newTitle, setNewTitle] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadTasks() {
    setLoading(true);
    const params = new URLSearchParams({ view });
    if (list !== "Tasks") params.set("list", list);
    const response = await fetch(`/api/tasks?${params}`);
    if (response.ok) setTasks(await response.json());
    setLoading(false);
  }

  useEffect(() => {
    loadTasks();
  }, [view, list]);
  // Tasks added from the command palette (Ctrl+K) show up straight away.
  useEffect(() => { const reload = () => loadTasks(); window.addEventListener("quickadd:created", reload); return () => window.removeEventListener("quickadd:created", reload); });

  // Plain-English dates in the add bar: "Renew passport next Friday", "call Amma tomorrow 6pm !"
  const parsed = useMemo(() => (newTitle.trim() ? parseQuickAdd(newTitle) : null), [newTitle]);

  async function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTitle.trim()) return;

    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: parsed?.title ?? newTitle, list, ...(parsed?.date ? { dueDate: ymd(parsed.date) } : {}), important: parsed?.important ?? false }),
    });
    if (response.ok) {
      setNewTitle("");
      loadTasks();
    }
  }

  async function updateTask(id: string, data: Partial<Task>) {
    const response = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    if (response.ok) setTasks((current) => current.map((task) => task.id === id ? { ...task, ...data } : task));
  }

  async function deleteTask(id: string) {
    const response = await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
    if (response.ok) setTasks((current) => current.filter((task) => task.id !== id));
  }

  const visibleTasks = useMemo(
    () => showCompleted ? tasks : tasks.filter((task) => !task.completed),
    [showCompleted, tasks],
  );
  const activeTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);
  const doneTasks = visibleTasks.filter((task) => task.completed);

  // Drag-and-drop (framer-motion Reorder). The new order shows at once and is saved when the drag ends.
  function reorder(next: Task[]) { setTasks((current) => [...next, ...current.filter((task) => task.completed)]); }
  async function saveOrder(order = activeTasks) {
    await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: order.map((task) => task.id) }) });
  }
  // Keyboard: arrow up/down on a task's grip moves it one place.
  function nudge(id: string, by: -1 | 1) {
    const from = activeTasks.findIndex((task) => task.id === id), to = from + by;
    if (from < 0 || to < 0 || to >= activeTasks.length) return;
    const next = [...activeTasks];
    [next[from], next[to]] = [next[to], next[from]];
    reorder(next);
    saveOrder(next);
  }
  const completedCount = tasks.filter((task) => task.completed).length;
  const viewTitle = view === "my-day" ? "My Day" : view === "important" ? "Important" : view === "planned" ? "Planned" : list;
  const viewDescription = view === "my-day" ? "Focus on what matters today." : "Keep your tasks moving forward.";

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="w-full border-b border-surface-muted bg-surface p-5 lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <div className="mb-7 flex items-center gap-3 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-on-accent"><ListTodo size={19} /></span>
          To Do
        </div>
        <nav className="grid grid-cols-2 gap-1 lg:block lg:space-y-1">
          <ViewButton active={view === "my-day"} icon={<CalendarDays size={17} />} label="My Day" count={view === "my-day" ? tasks.length : undefined} onClick={() => setView("my-day")} />
          <ViewButton active={view === "important"} icon={<Star size={17} />} label="Important" onClick={() => setView("important")} />
          <ViewButton active={view === "planned"} icon={<CalendarDays size={17} />} label="Planned" onClick={() => setView("planned")} />
          <ViewButton active={view === "all"} icon={<ListTodo size={17} />} label="All tasks" onClick={() => setView("all")} />
        </nav>
        <div className="mt-7 border-t border-surface-muted pt-5">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Lists</p>
          <button onClick={() => { setList("Tasks"); setView("all"); }} className={`flex w-full items-center gap-3 rounded-card px-3 py-2 text-sm ${list === "Tasks" && view === "all" ? "bg-surface-muted font-medium" : "text-gray-500 hover:bg-surface-muted"}`}>
            <span className="h-2.5 w-2.5 rounded-full bg-accent" /> Tasks
          </button>
        </div>
      </aside>

      <main className="w-full max-w-4xl flex-1 p-5 sm:p-8">
        <div className="mb-7 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <IconChip icon="tasks" />
            <div>
            <p className="mb-1 text-sm font-medium text-accent" suppressHydrationWarning>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
            <h1 className="text-3xl font-bold tracking-tight">{viewTitle}</h1>
            <p className="mt-1 text-sm text-gray-500">{viewDescription}</p>
            </div>
          </div>
          <button onClick={() => setShowCompleted((current) => !current)} className="hidden items-center gap-2 rounded-card border border-surface-muted bg-surface px-3 py-2 text-sm text-gray-500 hover:bg-surface-muted sm:flex">
            <Check size={16} /> {showCompleted ? "Hide completed" : "Show completed"}
          </button>
        </div>

        {/* Linear Cycle & Sprint Progress */}
        <LinearCycleProgress total={tasks.length} completed={completedCount} activeCycleName={`${viewTitle} Cycle`} />

        <form onSubmit={addTask} className="mb-6 flex items-center gap-3 rounded-card border border-surface-muted bg-surface p-3 shadow-sm transition focus-within:border-accent">
          <Plus className="shrink-0 text-accent" size={20} />
          <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="Add a task: “Renew passport next Friday”, “pay rent by Oct 5 !”" aria-label="Add a task" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-gray-400" />
          {parsed?.date && <span className="hidden shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent sm:flex" title={`Understood "${parsed.matched}"`}><Sparkles size={12} />{describeWhen(parsed)}{parsed.important ? " · !" : ""}</span>}
          <button type="submit" disabled={!newTitle.trim()} className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent disabled:cursor-not-allowed disabled:opacity-40">Add</button>
        </form>

        <section className="overflow-hidden rounded-card border border-surface-muted bg-surface shadow-sm">
          <div className="flex items-center justify-between border-b border-surface-muted px-5 py-3 text-sm text-gray-500">
            <span className="font-mono text-xs">{visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}</span>
            {completedCount > 0 && <button onClick={() => setShowCompleted((current) => !current)} className="flex items-center gap-1 text-xs hover:text-accent font-medium">{completedCount} completed <ChevronDown size={14} /></button>}
          </div>
          {loading ? <div className="p-8 text-center text-sm text-gray-500">Loading tasks...</div> : visibleTasks.length === 0 ? <EmptyState view={view} /> : <div>
            <Reorder.Group axis="y" values={activeTasks} onReorder={reorder} as="div">
              {activeTasks.map((task) => <DraggableTask key={task.id} task={task} onUpdate={updateTask} onDelete={deleteTask} onDrop={() => saveOrder()} onNudge={nudge} />)}
            </Reorder.Group>
            {doneTasks.map((task) => <TaskRow key={task.id} task={task} onUpdate={updateTask} onDelete={deleteTask} />)}
          </div>}
        </section>
      </main>
    </div>
  );
}

function ViewButton({ active, icon, label, count, onClick }: { active: boolean; icon: React.ReactNode; label: string; count?: number; onClick: () => void }) {
  return <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-card px-3 py-2 text-left text-sm ${active ? "bg-surface-muted font-semibold text-accent" : "text-gray-500 hover:bg-surface-muted"}`}>{icon}<span className="flex-1">{label}</span>{count ? <span className="text-xs">{count}</span> : null}</button>;
}

// An active task that can be dragged by its grip (so clicking the text and buttons still works).
function DraggableTask({ task, onUpdate, onDelete, onDrop, onNudge }: { task: Task; onUpdate: (id: string, data: Partial<Task>) => void; onDelete: (id: string) => void; onDrop: () => void; onNudge: (id: string, by: -1 | 1) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={task} as="div" dragListener={false} dragControls={controls} onDragEnd={onDrop} className="relative bg-surface" whileDrag={{ scale: 1.02, boxShadow: "var(--neu-lg)", zIndex: 10 }}>
      <TaskRow task={task} onUpdate={onUpdate} onDelete={onDelete}
        grip={<button type="button" aria-label={`Move "${task.title}" (drag, or use the arrow keys)`} onPointerDown={(event) => controls.start(event)}
          onKeyDown={(event) => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); onNudge(task.id, event.key === "ArrowUp" ? -1 : 1); } }}
          className="hit -ml-2 mt-0.5 cursor-grab touch-none text-gray-300 opacity-60 transition hover:text-gray-500 group-hover:opacity-100 active:cursor-grabbing"><GripVertical size={16} /></button>} />
    </Reorder.Item>
  );
}

function TaskRow({ task, onUpdate, onDelete, grip }: { task: Task; onUpdate: (id: string, data: Partial<Task>) => void; onDelete: (id: string) => void; grip?: React.ReactNode }) {
  return <motion.div layout className="group flex items-start gap-3 border-b border-surface-muted px-5 py-3.5 transition-colors hover:bg-surface-muted/30 last:border-b-0">
    {grip}
    <button aria-label={task.completed ? "Mark task incomplete" : "Mark task complete"} onClick={() => onUpdate(task.id, { completed: !task.completed })} className={`hit mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${task.completed ? "border-emerald-500 bg-emerald-500 text-white" : "border-gray-300 hover:border-accent"}`}>{task.completed && <Check size={13} strokeWidth={3} />}</button>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className={`text-sm font-medium ${task.completed ? "text-gray-400 line-through" : ""}`}>{task.title}</p>
        {/* Linear Priority Pill */}
        <button
          type="button"
          onClick={() => onUpdate(task.id, { important: !task.important })}
          className={`hit inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-medium transition ${
            task.important
              ? "bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
              : "bg-surface-muted text-gray-500 hover:bg-surface-muted/80"
          }`}
          title="Toggle priority (Linear issue style)"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${task.important ? "bg-red-500 animate-pulse" : "bg-gray-400"}`} />
          {task.important ? "Urgent" : "Normal"}
        </button>
      </div>
      {task.notes && <p className="mt-1 truncate text-xs text-gray-400">{task.notes}</p>}
      {task.dueDate && <p className="mt-1.5 flex items-center gap-1 text-[11px] font-mono text-gray-500"><CalendarDays size={12} />{new Date(task.dueDate).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</p>}
    </div>
    <button aria-label={task.important ? "Remove importance" : "Mark important"} onClick={() => onUpdate(task.id, { important: !task.important })} className={`hit mt-0.5 shrink-0 transition ${task.important ? "text-amber-500" : "text-gray-300 hover:text-amber-500"}`}><Star size={17} fill={task.important ? "currentColor" : "none"} /></button>
    <button aria-label="Delete task" onClick={() => onDelete(task.id)} className="hit mt-0.5 shrink-0 text-gray-300 opacity-0 transition-opacity hover:text-red-700 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"><Trash2 size={16} /></button>
  </motion.div>;
}

function EmptyState({ view }: { view: View }) {
  return <div className="p-12 text-center"><Flag className="mx-auto mb-3 text-accent" size={28} /><p className="text-sm font-medium">{view === "my-day" ? "Your day is clear" : "No tasks here yet"}</p><p className="mt-1 text-xs text-gray-500">Add a task above to get started.</p></div>;
}
