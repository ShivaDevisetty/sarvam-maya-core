"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, MapPinOff, Pencil, Plane, Plus, Trash2 } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { formatRange, localToday, mapLinks, STATUS, tripStatus, type TripDto, type TripStatus } from "@/lib/trips";
import { Card } from "@/components/ui/Card";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
import { BoardingPassCard } from "@/components/trips/BoardingPassCard";

// Leaflet touches window, so it only loads in the browser.
const TripMap = dynamic(() => import("@/components/trips/TripMap"), { ssr: false, loading: () => <div className="h-80 w-full animate-pulse rounded-card bg-surface" /> });

type Filter = "all" | "upcoming" | "completed";
type Form = { title: string; destination: string; country: string; startDate: string; endDate: string; notes: string };
const emptyForm: Form = { title: "", destination: "", country: "", startDate: "", endDate: "", notes: "" };
const inputClass = "w-full rounded-card border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";

export default function TripsPage() {
  const [trips, setTrips] = useState<TripDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [readOnly, setReadOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  async function load() {
    const response = await fetch("/api/trips");
    if (response.ok) { setTrips(await response.json()); setReadOnly(response.headers.get("X-Can-Write") === "0"); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  // Planned and Upcoming first, soonest start first; Completed after, most recent first.
  const today = localToday();
  const withStatus = useMemo(() => {
    const rows = trips.map((trip) => ({ trip, status: tripStatus(trip.startDate, trip.endDate, today) }));
    const open = rows.filter((row) => row.status !== "completed").sort((a, b) => a.trip.startDate.localeCompare(b.trip.startDate));
    const done = rows.filter((row) => row.status === "completed").sort((a, b) => b.trip.startDate.localeCompare(a.trip.startDate));
    return [...open, ...done];
  }, [trips, today]);

  const counts = { all: withStatus.length, upcoming: withStatus.filter((row) => row.status !== "completed").length, completed: withStatus.filter((row) => row.status === "completed").length };
  const shown = withStatus.filter((row) => filter === "all" || (filter === "completed") === (row.status === "completed"));

  function openAdd() { setEditingId(null); setForm(emptyForm); setError(""); setShowForm(true); }
  function openEdit(trip: TripDto) {
    setEditingId(trip.id);
    setForm({ title: trip.title === trip.destination ? "" : trip.title, destination: trip.destination, country: trip.country ?? "", startDate: trip.startDate.slice(0, 10), endDate: trip.endDate?.slice(0, 10) ?? "", notes: trip.notes ?? "" });
    setError("");
    setShowForm(true);
  }

  async function request(method: string, body?: unknown, query = "") {
    const response = await fetch(`/api/trips${query}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (response.status === 403) setReadOnly(true);
    return response;
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await request(editingId ? "PATCH" : "POST", { ...(editingId ? { id: editingId } : {}), ...form });
    setSaving(false);
    if (!response.ok) { setError(response.status === 403 ? "You have read-only access to Trips" : (await response.json().catch(() => null))?.error ?? "Could not save the trip"); return; }
    setShowForm(false);
    setEditingId(null);
    load();
  }

  async function remove(trip: TripDto) {
    if (!window.confirm(`Delete "${trip.title}"? This cannot be undone.`)) return;
    const response = await request("DELETE", undefined, `?id=${trip.id}`);
    if (response.ok) setTrips((current) => current.filter((item) => item.id !== trip.id));
  }

  async function retryLocation(trip: TripDto) {
    const response = await request("PATCH", { id: trip.id, retryLocation: true });
    if (response.ok) load();
  }

  const set = (key: keyof Form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconChip icon="trips" tint="peach" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold">My Destination Trips</h1>
              <span className="rounded-full border border-[#FF385C]/20 bg-[#FF385C]/10 px-2.5 py-0.5 text-xs font-mono font-medium text-[#FF385C]">
                Airbnb Boarding Passes
              </span>
            </div>
            <p className="text-sm text-gray-500">Trips you enter by hand, pinned on the map with aviation tear-off boarding passes.</p>
          </div>
        </div>
        {!readOnly && <button onClick={openAdd} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"><Plus size={16} /> Add trip</button>}
      </div>

      <TripMap trips={trips} />

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form {...formSlide} onSubmit={save} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6">
            <h2 className="mb-4 text-lg font-semibold">{editingId ? "Edit trip" : "New trip"}</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Destination <span className="text-red-600">*</span></span><input required maxLength={120} value={form.destination} onChange={set("destination")} placeholder="Lisbon" className={inputClass} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Country (filled in automatically if blank)</span><input maxLength={80} value={form.country} onChange={set("country")} placeholder="Portugal" className={inputClass} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Trip name (optional)</span><input maxLength={120} value={form.title} onChange={set("title")} placeholder="Summer city break" className={inputClass} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">From <span className="text-red-600">*</span></span><input required type="date" value={form.startDate} onChange={set("startDate")} className={inputClass} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">To (optional)</span><input type="date" min={form.startDate} value={form.endDate} onChange={set("endDate")} className={inputClass} /></label>
              <label className="flex flex-col gap-1 text-sm md:col-span-2 xl:col-span-3"><span className="text-gray-500">Notes (300 characters max)</span><textarea rows={2} maxLength={300} value={form.notes} onChange={set("notes")} className={inputClass} /></label>
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={saving} className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm font-medium text-gray-500 hover:bg-surface-muted">Cancel</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <FilterPills<Filter> value={filter} onChange={setFilter} options={[{ value: "all", label: `All (${counts.all})` }, { value: "upcoming", label: `Upcoming (${counts.upcoming})` }, { value: "completed", label: `Completed (${counts.completed})` }]} />

      {loading ? (
        <Card tint="peach"><p className="text-center text-sm text-orange-800">Loading trips...</p></Card>
      ) : shown.length === 0 ? (
        <div className="rounded-card border border-dashed border-surface-muted bg-surface p-12 text-center">
          <Plane className="mx-auto mb-3 text-accent" size={28} />
          <p className="text-sm font-medium">{trips.length === 0 ? "No trips yet" : "No trips in this view"}</p>
          {trips.length === 0 && !readOnly && <button onClick={openAdd} className="mt-2 text-xs font-medium text-accent">Add your first trip</button>}
        </div>
      ) : (
        <motion.div key={filter} variants={listContainer} initial="initial" animate="animate" className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(({ trip, status }) => (
            <motion.div key={trip.id} variants={listItem}>
              <BoardingPassCard
                trip={trip}
                status={status}
                readOnly={readOnly}
                onEdit={openEdit}
                onDelete={remove}
                onRetry={retryLocation}
              />
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

function TripCard({ trip, status, readOnly, onEdit, onDelete, onRetry }: { trip: TripDto; status: TripStatus; readOnly: boolean; onEdit: (trip: TripDto) => void; onDelete: (trip: TripDto) => void; onRetry: (trip: TripDto) => void }) {
  const links = mapLinks(trip.destination);
  return (
    <motion.div variants={listItem} {...cardHover}>
      <Card className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{[trip.destination, trip.country].filter(Boolean).join(", ")}</h2>
            {trip.title !== trip.destination && <p className="truncate text-xs text-gray-500">{trip.title}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[status].pill}`}>{STATUS[status].label}</span>
            {!readOnly && (
              <>
                <button onClick={() => onEdit(trip)} aria-label={`Edit ${trip.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-accent"><Pencil size={16} /></button>
                <button onClick={() => onDelete(trip)} aria-label={`Delete ${trip.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={16} /></button>
              </>
            )}
          </div>
        </div>
        <p className="text-sm font-medium">{formatRange(trip.startDate, trip.endDate)}</p>
        {trip.notes && <p className="text-sm text-gray-500">{trip.notes}</p>}
        {trip.lat === null && (
          <p className="flex items-center gap-2 text-xs text-gray-500"><MapPinOff size={14} /> No pin: location not found.{!readOnly && <button onClick={() => onRetry(trip)} className="font-medium text-accent">Retry</button>}</p>
        )}
        <div className="flex flex-col gap-1 border-t border-surface-muted pt-3 text-sm font-medium text-accent">
          {[["Open in Google Maps", links.google], ["Open in OpenStreetMap", links.osm], ["Directions", links.directions]].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className="flex items-center gap-1">{label} <ArrowUpRight size={14} /></a>
          ))}
        </div>
      </Card>
    </motion.div>
  );
}
