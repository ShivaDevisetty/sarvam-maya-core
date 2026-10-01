"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, Reorder, useDragControls } from "framer-motion";
import { Check, GripVertical, Plus, Target } from "lucide-react";
import { formSlide, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { IconChip } from "@/components/ui/IconChip";

type HabitLog = { id: string; date: string; completed: boolean };
type Habit = { id: string; name: string; targetPerWeek: number; logs: HabitLog[] };

export default function HabitsPage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const days = lastSevenDays();

  async function loadHabits() { setLoading(true); const response = await fetch("/api/habits"); if (response.ok) setHabits(await response.json()); setLoading(false); }
  useEffect(() => { loadHabits(); }, []);

  async function addHabit(formData: FormData) { const response = await fetch("/api/habits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: formData.get("name"), targetPerWeek: Number(formData.get("targetPerWeek")) }) }); if (response.ok) { setShowForm(false); loadHabits(); } }

  async function toggleToday(habit: Habit) { const response = await fetch(`/api/habits/${habit.id}/toggle-today`, { method: "POST" }); if (response.ok) loadHabits(); }

  // Drag-and-drop order (framer-motion Reorder), saved when a drag ends or after an arrow-key move.
  async function saveOrder(order = habits) { await fetch("/api/habits", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: order.map((h) => h.id) }) }); }
  function nudge(id: string, by: -1 | 1) {
    const from = habits.findIndex((h) => h.id === id), to = from + by;
    if (from < 0 || to < 0 || to >= habits.length) return;
    const next = [...habits];
    [next[from], next[to]] = [next[to], next[from]];
    setHabits(next);
    saveOrder(next);
  }

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3"><IconChip icon="habits" tint="lilac" /><div><h1 className="text-3xl font-bold">Habits</h1><p className="text-sm text-gray-500">Build consistency one small check-in at a time. Drag to reorder.</p></div></div>
        <button onClick={() => setShowForm((current) => !current)} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90"><Plus size={16} /> New habit</button>
      </div>
      <AnimatePresence initial={false}>{showForm && <motion.form {...formSlide} action={addHabit} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6"><div className="grid gap-4 sm:grid-cols-2"><Field label="Habit name" name="name" required placeholder="Read for 20 minutes" /><Field label="Target per week" name="targetPerWeek" type="number" min="1" max="7" defaultValue="7" required /></div><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button><button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent">Save habit</button></div></motion.form>}</AnimatePresence>
      {loading ? <Card tint="lilac"><div className="text-center text-sm text-gray-500">Loading habits...</div></Card>
        : habits.length === 0 ? <Card tint="lilac"><div className="p-6 text-center"><Target className="mx-auto mb-3 text-accent" size={28} /><p className="text-sm font-medium">No habits yet</p></div></Card>
        : <Reorder.Group axis="y" values={habits} onReorder={setHabits} className="flex flex-col gap-3">
            {habits.map((habit) => <HabitRow key={habit.id} habit={habit} days={days} onToggle={toggleToday} onDrop={() => saveOrder()} onNudge={nudge} />)}
          </Reorder.Group>}
    </motion.div>
  );
}

// One habit: grip, name and weekly count, the last seven days (today is the one you can tick), and the score.
function HabitRow({ habit, days, onToggle, onDrop, onNudge }: { habit: Habit; days: Date[]; onToggle: (habit: Habit) => void; onDrop: () => void; onNudge: (id: string, by: -1 | 1) => void }) {
  const controls = useDragControls();
  const completed = days.filter((day) => habit.logs.some((log) => dateKey(new Date(log.date)) === dateKey(day) && log.completed)).length;
  const today = days[days.length - 1];
  const met = completed >= habit.targetPerWeek;
  return (
    <Reorder.Item value={habit} dragListener={false} dragControls={controls} onDragEnd={onDrop} whileDrag={{ scale: 1.015, boxShadow: "var(--neu-lg)" }}
      className="group flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card bg-tint-lilac p-4 shadow-[var(--shadow)] sm:flex-nowrap sm:px-5">
      <button type="button" aria-label={`Move "${habit.name}" (drag, or use the arrow keys)`} onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); onNudge(habit.id, event.key === "ArrowUp" ? -1 : 1); } }}
        className="hit -ml-1 cursor-grab touch-none text-gray-400 opacity-60 transition hover:text-gray-600 group-hover:opacity-100 active:cursor-grabbing"><GripVertical size={18} /></button>
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold">{habit.name}</h2>
        <p className="mt-0.5 text-xs text-gray-500">{completed} of {habit.targetPerWeek} this week</p>
      </div>
      <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-start sm:gap-2">
        {days.map((day) => {
          const done = habit.logs.some((log) => dateKey(new Date(log.date)) === dateKey(day) && log.completed);
          const isToday = dateKey(day) === dateKey(today);
          return (
            <div key={dateKey(day)} className="flex flex-col items-center gap-1">
              <button aria-label={`${isToday ? "Toggle" : "View"} ${day.toLocaleDateString()}`} aria-pressed={done} disabled={!isToday} onClick={() => onToggle(habit)}
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${done ? "border-accent bg-accent text-on-accent" : "border-gray-300 text-transparent"} ${isToday ? "cursor-pointer ring-2 ring-accent/30 ring-offset-2 ring-offset-transparent hover:border-accent" : "cursor-default"}`}>{done && <Check size={14} />}</button>
              <span className={`text-[10px] ${isToday ? "font-bold text-accent" : "text-gray-500"}`}>{day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span>
            </div>
          );
        })}
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold max-sm:hidden ${met ? "bg-emerald-100 text-emerald-800" : "bg-glass/65 text-accent"}`}>{completed}/{habit.targetPerWeek}</span>
    </Reorder.Item>
  );
}

function lastSevenDays() { const today = new Date(); return Array.from({ length: 7 }, (_, index) => { const date = new Date(today); date.setDate(today.getDate() - 6 + index); return date; }); }
function dateKey(date: Date) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`; }
function Field({ label, name, type = "text", required, placeholder, defaultValue, min, max }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string; min?: string; max?: string }) { return <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">{label}</span><input name={name} type={type} min={min} max={max} required={required} placeholder={placeholder} defaultValue={defaultValue} className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label>; }
