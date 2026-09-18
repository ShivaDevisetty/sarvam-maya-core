"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, List, Plus, Sparkles } from "lucide-react";
import { ClockCard } from "@/components/calendar/ClockCard";
import { DateChips } from "@/components/calendar/DateChips";
import { EventDetail } from "@/components/calendar/EventDetail";
import { EventForm } from "@/components/calendar/EventForm";
import { EventTile } from "@/components/calendar/EventTile";
import { MonthGrid } from "@/components/calendar/MonthGrid";
import { Card } from "@/components/ui/Card";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
import { pageEnter } from "@/lib/motion";
import { motion } from "framer-motion";

type View = "week" | "month" | "year";
type CalendarEvent = { id: string; title: string; startsAt: string; endsAt: string | null; location: string | null; notes: string | null; color: string; icon: string; allDay: boolean; repeatRule: string; participants: string[]; reminderEnabled: boolean; category: string | null; };

export default function CalendarPage() {
  const [anchor, setAnchor] = useState(new Date());
  const [view, setView] = useState<View>("week");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  async function loadEvents() { setLoading(true); const range = rangeFor(view, anchor); const response = await fetch(`/api/calendar?start=${range.start.toISOString()}&end=${range.end.toISOString()}`); if (response.ok) setEvents(await response.json()); setLoading(false); }
  useEffect(() => { loadEvents(); }, [anchor, view]);

  async function saveEvent(payload: Record<string, unknown>) { const response = await fetch(payload.id ? `/api/calendar/${payload.id}` : "/api/calendar", { method: payload.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); if (response.ok) { setShowForm(false); setSelectedEvent(null); loadEvents(); } }
  async function deleteEvent() { if (!selectedEvent) return; const response = await fetch(`/api/calendar/${selectedEvent.id}`, { method: "DELETE" }); if (response.ok) { setSelectedEvent(null); loadEvents(); } }
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const selectedKey = dateKey(selectedDate);
  const dayEvents = events.filter((event) => dateKey(new Date(event.startsAt)) === selectedKey);
  const monthLabel = anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  if (!mounted) return null; // today's date and locale differ between server and browser; render after mount

  return <motion.div {...pageEnter} className="min-h-screen bg-surface-muted p-5 sm:p-8"><div className="mx-auto max-w-[1450px]"><header className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><div className="flex items-center gap-3"><IconChip icon={CalendarDays} tint="lilac" size={21} /><div><p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><Sparkles size={13} /> Your rhythm</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Calendar</h1></div></div><div className="flex items-center gap-2"><button onClick={() => { setAnchor(new Date()); setSelectedDate(new Date()); }} className="rounded-full bg-white/65 px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-white">Today</button><button onClick={() => setShowForm(true)} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20"><Plus size={16} /> New event</button></div></header><div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]"><main className="min-w-0 space-y-5"><ClockCard /><DateChips date={selectedDate} onChange={(date) => { setSelectedDate(date); setAnchor(date); }} /><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-widest text-gray-400">{view === "week" ? "Weekly rhythm" : view === "month" ? monthLabel : "The year at a glance"}</p><h2 className="mt-1 text-xl font-bold">{view === "week" ? `${days[0].toLocaleDateString([], { month: "short", day: "numeric" })} - ${days[6].toLocaleDateString([], { month: "short", day: "numeric" })}` : view === "month" ? monthLabel : anchor.getFullYear()}</h2></div><FilterPills options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} value={view} onChange={setView} /></div>{loading ? <Card tint="lilac"><p className="text-sm text-gray-500">Loading your calendar...</p></Card> : view === "month" ? <Card tint="white" padding="compact"><MonthGrid month={anchor} events={events} selectedDate={selectedKey} onSelectDate={setSelectedDate} onSelectEvent={setSelectedEvent} /></Card> : view === "year" ? <YearView year={anchor.getFullYear()} events={events} onSelect={(month) => { setAnchor(new Date(anchor.getFullYear(), month, 1)); setView("month"); }} /> : <WeekView days={days} events={events} onSelect={setSelectedEvent} />}</main><section className="xl:sticky xl:top-5 xl:h-fit">{selectedEvent ? <EventDetail event={selectedEvent} onEdit={() => setShowForm(true)} onDelete={deleteEvent} onClose={() => setSelectedEvent(null)} /> : <Card tint="peach" className="min-h-[360px]"><div className="flex h-full flex-col justify-between"><div><IconChip icon={List} tint="peach" /><p className="mt-6 text-xs font-semibold uppercase tracking-widest text-orange-800">Selected day</p><h2 className="mt-2 text-3xl font-bold text-orange-950">{selectedDate.toLocaleDateString([], { weekday: "long" })}</h2><p className="mt-1 text-sm text-orange-800">{selectedDate.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })}</p></div><div><p className="text-sm text-orange-800">{dayEvents.length ? `${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"} planned` : "A quiet day is still a plan."}</p><button onClick={() => setShowForm(true)} className="mt-4 flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-orange-800"><Plus size={15} /> Add to this day</button></div></div></Card>}</section></div></div>{showForm && <EventForm event={selectedEvent} date={dateKey(selectedDate)} onClose={() => { setShowForm(false); setSelectedEvent(null); }} onSubmit={saveEvent} />}</motion.div>;
}

function WeekView({ days, events, onSelect }: { days: Date[]; events: CalendarEvent[]; onSelect: (event: CalendarEvent) => void }) { return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">{days.map((day) => { const dayEvents = events.filter((event) => dateKey(new Date(event.startsAt)) === dateKey(day)); return <Card key={dateKey(day)} tint={isToday(day) ? "lilac" : "white"} padding="compact" className="min-h-44"><div className="mb-4 flex items-center justify-between"><span className="text-xs font-semibold uppercase text-gray-400">{day.toLocaleDateString([], { weekday: "short" })}</span><span className={`text-xl font-bold ${isToday(day) ? "text-accent" : "text-gray-700"}`}>{day.getDate()}</span></div><div className="space-y-2">{dayEvents.map((event) => <EventTile key={`${event.id}-${event.startsAt}`} event={event} onClick={() => onSelect(event)} />)}{dayEvents.length === 0 && <p className="text-xs text-gray-400">Open space</p>}</div></Card>; })}</div>; }
function YearView({ year, events, onSelect }: { year: number; events: CalendarEvent[]; onSelect: (month: number) => void }) { return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 12 }, (_, month) => { const count = events.filter((event) => new Date(event.startsAt).getMonth() === month).length; return <button type="button" key={month} onClick={() => onSelect(month)} className="rounded-card bg-white/65 p-5 text-left shadow-[0_14px_35px_rgba(86,76,150,0.08)] hover:-translate-y-1"><p className="text-sm font-semibold">{new Date(year, month, 1).toLocaleDateString([], { month: "long" })}</p><div className="mt-4 h-2 rounded-full bg-surface-muted"><div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, count * 18)}%` }} /></div><p className="mt-2 text-xs text-gray-500">{count} event{count === 1 ? "" : "s"}</p></button>; })}</div>; }
function rangeFor(view: View, anchor: Date) { if (view === "year") return { start: new Date(anchor.getFullYear(), 0, 1), end: new Date(anchor.getFullYear() + 1, 0, 1) }; if (view === "month") return { start: new Date(anchor.getFullYear(), anchor.getMonth(), 1), end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1) }; const start = new Date(anchor); start.setDate(anchor.getDate() - anchor.getDay()); start.setHours(0, 0, 0, 0); const end = new Date(start); end.setDate(start.getDate() + 7); return { start, end }; }
function weekDays(date: Date) { const start = new Date(date); start.setDate(date.getDate() - date.getDay()); return Array.from({ length: 7 }, (_, index) => { const day = new Date(start); day.setDate(start.getDate() + index); return day; }); }
function dateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function isToday(date: Date) { return dateKey(date) === dateKey(new Date()); }
