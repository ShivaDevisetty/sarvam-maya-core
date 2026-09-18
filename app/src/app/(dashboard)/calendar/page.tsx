"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, MapPin, Plus, Trash2, X } from "lucide-react";

type CalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  notes: string | null;
  shared: boolean;
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarPage() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function loadEvents() {
    setLoading(true);
    const response = await fetch(`/api/calendar?start=${encodeURIComponent(month.toISOString())}&end=${encodeURIComponent(addMonths(month, 1).toISOString())}`);
    if (response.ok) setEvents(await response.json());
    setLoading(false);
  }

  useEffect(() => {
    loadEvents();
  }, [month]);

  async function createEvent(formData: FormData) {
    const date = String(formData.get("date"));
    const startTime = String(formData.get("startTime"));
    const endTime = String(formData.get("endTime"));
    const response = await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: formData.get("title"),
        startsAt: `${date}T${startTime}:00`,
        endsAt: endTime ? `${date}T${endTime}:00` : null,
        location: formData.get("location"),
        notes: formData.get("notes"),
      }),
    });
    if (response.ok) {
      setShowForm(false);
      loadEvents();
    }
  }

  async function deleteEvent(id: string) {
    const response = await fetch(`/api/calendar?id=${id}`, { method: "DELETE" });
    if (response.ok) setEvents((current) => current.filter((event) => event.id !== id));
  }

  const days = useMemo(() => monthDays(month), [month]);
  const selectedEvents = events.filter((event) => dateKey(new Date(event.startsAt)) === selectedDate);
  const monthLabel = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="min-h-screen bg-surface-muted p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-accent">Your schedule</p>
            <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
            <p className="mt-1 text-sm text-gray-500">See what is ahead and keep your days organized.</p>
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center justify-center gap-2 rounded-card bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"><Plus size={17} /> New event</button>
        </header>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-card border border-surface-muted bg-surface p-4 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} className="rounded-full p-2 text-gray-500 hover:bg-surface-muted"><ChevronLeft size={18} /></button>
                <h2 className="min-w-36 text-center text-lg font-semibold">{monthLabel}</h2>
                <button aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))} className="rounded-full p-2 text-gray-500 hover:bg-surface-muted"><ChevronRight size={18} /></button>
              </div>
              <button onClick={() => { const today = new Date(); setMonth(startOfMonth(today)); setSelectedDate(dateKey(today)); }} className="rounded-card border border-surface-muted px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-surface-muted">Today</button>
            </div>

            <div className="grid grid-cols-7 border-b border-surface-muted pb-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-400">{DAY_NAMES.map((day) => <div key={day}>{day}</div>)}</div>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {days.map((day) => {
                const key = dateKey(day.date);
                const dayEvents = events.filter((event) => dateKey(new Date(event.startsAt)) === key);
                const selected = key === selectedDate;
                const currentMonth = day.date.getMonth() === month.getMonth();
                return <button key={key} onClick={() => setSelectedDate(key)} className={`min-h-20 rounded-card p-2 text-left transition-colors sm:min-h-24 ${selected ? "bg-accent text-white" : "hover:bg-surface-muted"} ${!currentMonth ? "opacity-35" : ""}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm ${isToday(day.date) && !selected ? "bg-accent text-white" : ""}`}>{day.date.getDate()}</span>
                  <div className="mt-1 space-y-1">{dayEvents.slice(0, 2).map((event) => <p key={event.id} className={`truncate rounded px-1 text-[10px] ${selected ? "bg-white/20" : "bg-accent/10 text-accent"}`}>{event.title}</p>)}{dayEvents.length > 2 && <p className="text-[10px] opacity-70">+{dayEvents.length - 2} more</p>}</div>
                </button>;
              })}
            </div>
          </section>

          <aside className="rounded-card border border-surface-muted bg-surface p-5">
            <div className="mb-5 flex items-center justify-between">
              <div><p className="text-xs font-medium uppercase tracking-wide text-accent">Agenda</p><h2 className="mt-1 text-xl font-semibold">{formatLongDate(selectedDate)}</h2></div>
              <button aria-label="Add event on selected day" onClick={() => setShowForm(true)} className="rounded-full bg-surface-muted p-2 text-accent hover:opacity-75"><Plus size={17} /></button>
            </div>
            {loading ? <p className="text-sm text-gray-500">Loading events...</p> : selectedEvents.length === 0 ? <div className="rounded-card bg-surface-muted p-5 text-center text-sm text-gray-500">Nothing scheduled for this day.</div> : <div className="space-y-3">{selectedEvents.map((event) => <EventCard key={event.id} event={event} onDelete={deleteEvent} />)}</div>}
          </aside>
        </div>
      </div>

      {showForm && <EventForm date={selectedDate} onClose={() => setShowForm(false)} onSubmit={createEvent} />}
    </div>
  );
}

function EventCard({ event, onDelete }: { event: CalendarEvent; onDelete: (id: string) => void }) {
  return <div className="group border-l-4 border-accent bg-surface-muted p-4"><div className="flex items-start justify-between gap-3"><p className="font-medium">{event.title}</p><button aria-label="Delete event" onClick={() => onDelete(event.id)} className="text-gray-400 opacity-0 hover:text-red-500 group-hover:opacity-100"><Trash2 size={15} /></button></div><p className="mt-2 flex items-center gap-2 text-xs text-gray-500"><Clock3 size={14} />{formatTime(event.startsAt)}{event.endsAt ? ` - ${formatTime(event.endsAt)}` : ""}</p>{event.location && <p className="mt-1 flex items-center gap-2 text-xs text-gray-500"><MapPin size={14} />{event.location}</p>}{event.notes && <p className="mt-3 text-xs leading-5 text-gray-500">{event.notes}</p>}</div>;
}

function EventForm({ date, onClose, onSubmit }: { date: string; onClose: () => void; onSubmit: (data: FormData) => void }) {
  return <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/30 p-5"><div className="w-full max-w-md rounded-card bg-surface p-6 shadow-xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">New event</h2><button aria-label="Close" onClick={onClose} className="rounded-full p-1 text-gray-400 hover:bg-surface-muted"><X size={18} /></button></div><form action={onSubmit} className="space-y-4"><Field label="Title" name="title" required placeholder="What is happening?" /><div className="grid grid-cols-3 gap-3"><Field label="Date" name="date" type="date" required defaultValue={date} /><Field label="Starts" name="startTime" type="time" required defaultValue="09:00" /><Field label="Ends" name="endTime" type="time" defaultValue="10:00" /></div><Field label="Location" name="location" placeholder="Optional" /><label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Notes</span><textarea name="notes" rows={3} className="resize-none rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button><button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white">Save event</button></div></form></div></div>;
}

function Field({ label, name, type = "text", required, placeholder, defaultValue }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string }) {
  return <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">{label}</span><input name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label>;
}

function startOfMonth(date: Date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function addMonths(date: Date, amount: number) { return new Date(date.getFullYear(), date.getMonth() + amount, 1); }
function monthDays(month: Date) { const first = startOfMonth(month); const start = new Date(first); start.setDate(first.getDate() - first.getDay()); return Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return { date }; }); }
function dateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function isToday(date: Date) { return dateKey(date) === dateKey(new Date()); }
function formatLongDate(key: string) { return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); }
function formatTime(value: string) { return new Date(value).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); }
