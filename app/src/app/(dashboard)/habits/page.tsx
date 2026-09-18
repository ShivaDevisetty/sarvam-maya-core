"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Target } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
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

  return <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8"><div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><IconChip icon={Target} tint="lilac" /><div><h1 className="text-3xl font-bold">Habits</h1><p className="text-sm text-gray-500">Build consistency one small check-in at a time.</p></div></div><button onClick={() => setShowForm((current) => !current)} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"><Plus size={16} /> New habit</button></div>
    <AnimatePresence initial={false}>{showForm && <motion.form {...formSlide} action={addHabit} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6"><div className="grid gap-4 sm:grid-cols-2"><Field label="Habit name" name="name" required placeholder="Read for 20 minutes" /><Field label="Target per week" name="targetPerWeek" type="number" min="1" max="7" defaultValue="7" required /></div><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button><button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white">Save habit</button></div></motion.form>}</AnimatePresence>
    {loading ? <Card tint="lilac"><div className="text-center text-sm text-gray-500">Loading habits...</div></Card> : habits.length === 0 ? <Card tint="lilac"><div className="p-6 text-center"><Target className="mx-auto mb-3 text-violet-600" size={28} /><p className="text-sm font-medium">No habits yet</p></div></Card> : <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 lg:grid-cols-2">{habits.map((habit) => <HabitCard key={habit.id} habit={habit} days={days} onToggle={toggleToday} />)}</motion.div>}
  </motion.div>;
}

function HabitCard({ habit, days, onToggle }: { habit: Habit; days: Date[]; onToggle: (habit: Habit) => void }) { const completed = days.filter((day) => habit.logs.some((log) => dateKey(new Date(log.date)) === dateKey(day) && log.completed)).length; const today = days[days.length - 1]; return <motion.article variants={listItem} {...cardHover} className="rounded-card bg-tint-lilac p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{habit.name}</h2><p className="mt-1 text-xs text-gray-500">{completed} of {habit.targetPerWeek} this week</p></div><span className="rounded-full bg-white/65 px-2.5 py-1 text-xs font-medium text-accent">{completed}/{habit.targetPerWeek}</span></div><div className="mt-5 grid grid-cols-7 gap-2">{days.map((day) => { const done = habit.logs.some((log) => dateKey(new Date(log.date)) === dateKey(day) && log.completed); const isToday = dateKey(day) === dateKey(today); return <div key={dateKey(day)} className="flex flex-col items-center gap-2"><button aria-label={`${isToday ? "Toggle" : "View"} ${day.toLocaleDateString()}`} disabled={!isToday} onClick={() => onToggle(habit)} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${done ? "border-accent bg-accent text-white" : "border-gray-200 text-transparent"} ${isToday ? "cursor-pointer hover:border-accent" : "cursor-default"}`}>{done && <Check size={14} />}</button><span className="text-[10px] text-gray-400">{day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span></div>; })}</div></motion.article>; }

function lastSevenDays() { const today = new Date(); return Array.from({ length: 7 }, (_, index) => { const date = new Date(today); date.setDate(today.getDate() - 6 + index); return date; }); }
function dateKey(date: Date) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`; }
function Field({ label, name, type = "text", required, placeholder, defaultValue, min, max }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string; min?: string; max?: string }) { return <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">{label}</span><input name={name} type={type} min={min} max={max} required={required} placeholder={placeholder} defaultValue={defaultValue} className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label>; }
