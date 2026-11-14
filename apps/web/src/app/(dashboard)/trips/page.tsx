"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Link2, MapPin, Plus, Search, Sparkles, X } from "@/components/icons/lucide";
import { listContainer, listItem, pageEnter } from "@/lib/motion";
import { CATEGORIES, cleanLink, MAX_LINKS, STATUS, STATUSES, type TripDto, type TripStatus } from "@/lib/trips";
import { DestinationCard } from "@/components/trips/DestinationCard";
import { DestinationPicker } from "@/components/trips/DestinationPicker";
import { TripPlannerCard } from "@/components/trips/TripPlannerCard";
import { CountUp } from "@/components/ui/CountUp";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fab } from "@/components/ui/Fab";
import { Segmented } from "@/components/ui/Segmented";
import { percent } from "@/lib/displayState";

// Leaflet touches window, so it only loads in the browser.
const TripMap = dynamic(() => import("@/components/trips/TripMap"), { ssr: false, loading: () => <div className="h-[min(440px,55vh)] min-h-72 w-full animate-pulse rounded-card bg-surface" /> });

const REGIONS = ["Asia", "Europe", "Africa", "Americas", "Oceania", "Antarctic"] as const;
const COUNTRY_TOTAL = 195;
type Filter = "all" | TripStatus | "favorite";
type Sort = "must" | "az" | "country";
type Form = { destination: string; country: string; title: string; status: TripStatus; favorite: boolean; category: string; startDate: string; endDate: string; notes: string; links: string[]; lat?: number; lng?: number; countryCode?: string };
const emptyForm: Form = { destination: "", country: "", title: "", status: "dream", favorite: false, category: "", startDate: "", endDate: "", notes: "", links: [""] };
const inputClass = "w-full rounded-xl border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";

export default function TripsPage() {
  const [trips, setTrips] = useState<TripDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [readOnly, setReadOnly] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("must");
  const [focus, setFocus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  async function load() {
    const response = await fetch("/api/trips");
    if (response.ok) { setTrips(await response.json()); setReadOnly(response.headers.get("X-Can-Write") === "0"); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    function handlePlan() {
      setEditingId(null);
      setForm(emptyForm);
    }
    window.addEventListener("trip:plan", handlePlan);
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "plan") {
      handlePlan();
    }
    return () => window.removeEventListener("trip:plan", handlePlan);
  }, []);

  // Lifetime progress: visited places, countries and world regions.
  const stats = useMemo(() => {
    const visited = trips.filter((t) => t.status === "visited");
    const countries = new Set(visited.map((t) => t.countryCode).filter(Boolean));
    const listed = new Set(trips.map((t) => t.countryCode).filter(Boolean));
    const regions = new Set(visited.map((t) => t.facts?.region).filter(Boolean));
    return { total: trips.length, visited: visited.length, planned: trips.filter((t) => t.status === "planned").length, countries: countries.size, listed: listed.size, regions };
  }, [trips]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = trips.filter((t) =>
      (filter === "all" || (filter === "favorite" ? t.favorite : t.status === filter)) &&
      (!category || t.category === category) &&
      (!q || [t.destination, t.title, t.country, t.notes, t.category].some((v) => v?.toLowerCase().includes(q))));
    if (sort === "az") return [...rows].sort((a, b) => a.destination.localeCompare(b.destination));
    if (sort === "country") return [...rows].sort((a, b) => (a.country ?? "~").localeCompare(b.country ?? "~") || a.destination.localeCompare(b.destination));
    return rows; // API order: must-see first, then A-Z
  }, [trips, filter, category, query, sort]);

  const count = (f: Filter) => (f === "all" ? trips.length : f === "favorite" ? trips.filter((t) => t.favorite).length : trips.filter((t) => t.status === f).length);

  function openAdd(prefill: Partial<Form> = {}) { setEditingId(null); setForm({ ...emptyForm, ...prefill }); setError(""); }
  function openEdit(trip: TripDto) {
    setEditingId(trip.id);
    setForm({ destination: trip.destination, country: trip.country ?? "", title: trip.title === trip.destination ? "" : trip.title, status: trip.status, favorite: trip.favorite, category: trip.category ?? "", startDate: trip.startDate?.slice(0, 10) ?? "", endDate: trip.endDate?.slice(0, 10) ?? "", notes: trip.notes ?? "", links: trip.links.length ? trip.links : [""] });
    setError("");
  }

  // Click on the map: look up what's there and open "Add a place" with it filled in.
  async function pickOnMap(lat: number, lng: number) {
    if (readOnly || form) return;
    setLocating(true);
    const response = await fetch(`/api/trips/reverse?lat=${lat}&lng=${lng}`).catch(() => null);
    const place = response?.ok ? await response.json() : { lat, lng };
    setLocating(false);
    openAdd({ destination: place.name ?? "", country: place.country ?? "", countryCode: place.countryCode ?? undefined, lat, lng });
  }

  async function request(method: string, body?: unknown, search = "") {
    const response = await fetch(`/api/trips${search}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (response.status === 403) setReadOnly(true);
    return response;
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    const links = form.links.map((l) => l.trim()).filter(Boolean);
    if (links.some((l) => !cleanLink(l))) { setError("Links must be web addresses, like youtube.com/watch?v=…"); return; }
    setSaving(true);
    setError("");
    const { lat, lng, countryCode, ...fields } = form;
    const body = { ...fields, links, category: form.category || null, ...(editingId ? { id: editingId } : { lat, lng, countryCode }) };
    const response = await request(editingId ? "PATCH" : "POST", body);
    setSaving(false);
    if (!response.ok) { setError(response.status === 403 ? "You have read-only access to Trips" : (await response.json().catch(() => null))?.error ?? "Could not save the place"); return; }
    const saved = await response.json();
    setForm(null);
    await load();
    setFocus(saved.id);
  }

  async function patch(trip: TripDto, data: Partial<TripDto>) {
    setTrips((current) => current.map((t) => (t.id === trip.id ? { ...t, ...data } : t)));
    const response = await request("PATCH", { id: trip.id, ...data });
    if (!response.ok) load();
    else if ("status" in data) load(); // dates may have been filled in
  }

  async function remove(trip: TripDto) {
    if (!window.confirm(`Remove "${trip.destination}" from your bucket list?`)) return;
    const response = await request("DELETE", undefined, `?id=${trip.id}`);
    if (response.ok) setTrips((current) => current.filter((item) => item.id !== trip.id));
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col">
      <PageHeader
        title="Travel"
        subtitle="Your bucket list: places to see in this lifetime. Click the map to drop a pin, or add one by name."
      />
      <div className="flex flex-col gap-6 p-5 sm:p-8">

      {/* Lifetime progress */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="On the list" value={<CountUp value={stats.total} />} sub={`${stats.listed} ${stats.listed === 1 ? "country" : "countries"} · ${stats.planned} planned`} />
        <Stat label="Visited" value={<CountUp value={stats.visited} />} sub={stats.total ? `${percent(stats.visited / stats.total)} of your list` : "Nothing yet"} bar={stats.total ? stats.visited / stats.total : 0} color={STATUS.visited.pin} />
        <Stat wide label="Countries visited" value={<><CountUp value={stats.countries} /><span className="text-base font-medium text-gray-400">/{COUNTRY_TOTAL}</span></>} sub={`${((stats.countries / COUNTRY_TOTAL) * 100).toFixed(1)}% of the world`} bar={stats.countries / COUNTRY_TOTAL} color="var(--accent)" />
        <div className="rounded-card bg-surface p-4 shadow-card max-xl:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">World regions</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{stats.regions.size}<span className="text-base font-medium text-gray-400">/{REGIONS.length}</span></p>
          <div className="mt-2 flex flex-wrap gap-1">
            {REGIONS.map((r) => <span key={r} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${stats.regions.has(r) ? "bg-accent text-on-accent" : "bg-surface-muted text-gray-500"}`}>{r}</span>)}
          </div>
        </div>
      </div>

      <div className="relative">
        <TripMap trips={trips} focus={focus} onPick={readOnly ? undefined : pickOnMap} onSelect={setFocus} />
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-xl liquid-glass px-3 py-1.5 text-xs">
          {STATUSES.map((s) => <span key={s} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[s].pin }} />{STATUS[s].label}</span>)}
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-fg" />Must see</span>
        </div>
        {locating && <div className="absolute inset-x-0 top-3 z-[400] mx-auto w-fit rounded-full liquid-glass px-3 py-1.5 text-xs font-medium">Finding that place…</div>}
      </div>

      {!readOnly && (
        <TripPlannerCard
          onPlanTrip={(dest) => {
            const primaryName = dest.displayName.split(",")[0]?.trim() || dest.displayName;
            openAdd({
              destination: primaryName,
              country: dest.country ?? "",
              lat: dest.lat,
              lng: dest.lng,
            });
          }}
        />
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<Filter> label="Filter places" wrap value={filter} onChange={setFilter}
          options={(["all", "dream", "planned", "visited", "favorite"] as Filter[]).map((f) => ({ value: f, label: <>{f === "favorite" && <Heart size={13} />}{f === "all" ? "All" : f === "favorite" ? "Must see" : STATUS[f].label}<span className="opacity-70">{count(f)}</span></> }))} />
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl bg-surface px-3 py-2 text-sm shadow-sm">
          <option value="">All kinds</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-xl bg-surface px-3 py-2 text-sm shadow-sm">
          <option value="must">Must see first</option><option value="az">A to Z</option><option value="country">By country</option>
        </select>
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm shadow-sm sm:max-w-xs">
          <Search size={15} className="text-gray-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search places, notes…" aria-label="Search places" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>
      </div>

      {loading ? (
        <p className="rounded-card bg-surface p-10 text-center text-sm text-gray-500 shadow-sm">Loading your bucket list…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-card border border-dashed border-surface-muted bg-surface p-12 text-center">
          <Sparkles className="mx-auto mb-3 text-accent" size={28} />
          <p className="font-medium">{trips.length === 0 ? "Where do you dream of going?" : "Nothing matches these filters"}</p>
          {trips.length === 0 && !readOnly && <p className="mt-1 text-sm text-gray-500">Click anywhere on the map, or <button onClick={() => openAdd()} className="font-medium text-accent">add a place by name</button>.</p>}
        </div>
      ) : (
        <motion.div key={`${filter}${category}${sort}`} variants={listContainer} initial="initial" animate="animate" className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((trip) => (
            <motion.div key={trip.id} data-search-id={trip.id} variants={listItem}>
              <DestinationCard trip={trip} readOnly={readOnly} selected={focus === trip.id} onSelect={() => setFocus(trip.id)}
                onEdit={() => openEdit(trip)} onDelete={() => remove(trip)} onRetry={() => request("PATCH", { id: trip.id, retryLocation: true }).then(load)} onPatch={(data) => patch(trip, data)} />
            </motion.div>
          ))}
        </motion.div>
      )}

      <AnimatePresence>
        {form && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm sm:items-center"
            onClick={(e) => e.target === e.currentTarget && setForm(null)}>
            <motion.form initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="place-form-title"
              className="w-full max-w-2xl rounded-[28px] liquid-glass p-6">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-accent">{editingId ? "Edit place" : "Add to your bucket list"}</p>
                  <h2 id="place-form-title" className="mt-1 text-2xl font-bold">{form.destination || "A new place"}</h2>
                  {form.lat !== undefined && <p className="mt-1 flex items-center gap-1 text-xs text-gray-500"><MapPin size={12} /> Pinned from the map at {form.lat}, {form.lng}</p>}
                </div>
                <button type="button" aria-label="Close" onClick={() => setForm(null)} className="rounded-full bg-surface-muted p-2 text-gray-500"><X size={17} /></button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Place *" group>
                  <DestinationPicker
                    value={form.destination}
                    onSelect={(dest) => {
                      const primaryName = dest.displayName.split(",")[0]?.trim() || dest.displayName;
                      setForm((prev) => {
                        if (!prev) return null;
                        return {
                          ...prev,
                          destination: primaryName,
                          country: dest.country || prev.country,
                          lat: dest.lat !== undefined ? dest.lat : prev.lat,
                          lng: dest.lng !== undefined ? dest.lng : prev.lng,
                        };
                      });
                    }}
                    placeholder="Santorini, Kyoto, Yosemite…"
                  />
                </Field>
                <Field label="Country (found automatically if blank)"><input maxLength={80} value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="Greece" className={inputClass} /></Field>

                <Field label="Status" group>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1">
                    {STATUSES.map((s) => (
                      <button key={s} type="button" aria-pressed={form.status === s} onClick={() => set("status", s)}
                        className={`rounded-lg px-2 py-1.5 text-sm font-medium transition ${form.status === s ? "bg-surface text-fg shadow-sm" : "text-gray-500"}`}>{STATUS[s].label}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Kind of place">
                  <select value={form.category} onChange={(e) => set("category", e.target.value)} className={inputClass}><option value="">Choose…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
                </Field>

                <Field label={form.status === "visited" ? "When you went (optional)" : "When (optional)"}><input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} className={inputClass} /></Field>
                <Field label="Until (optional)"><input type="date" min={form.startDate} disabled={!form.startDate} value={form.endDate} onChange={(e) => set("endDate", e.target.value)} className={inputClass} /></Field>

                <Field label="A name for it (optional)"><input maxLength={120} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Honeymoon, 40th birthday…" className={inputClass} /></Field>
                <label className="flex items-center gap-3 self-end rounded-xl bg-surface-muted px-3 py-2.5 text-sm">
                  <input type="checkbox" checked={form.favorite} onChange={(e) => set("favorite", e.target.checked)} className="h-4 w-4" />
                  <Heart size={15} className="text-danger" /> Must see in this lifetime
                </label>

                <Field label="Why go, what to do (1000 characters)" wide><textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Sunset at Oia, the caldera hike, stay in a cave hotel…" className={inputClass} /></Field>

                <div className="sm:col-span-2">
                  <p className="mb-1 text-sm text-gray-500">Links: blogs, videos, reels, places to stay</p>
                  <div className="space-y-2">
                    {form.links.map((link, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Link2 size={15} className="shrink-0 text-gray-400" />
                        <input value={link} inputMode="url" onChange={(e) => set("links", form.links.map((l, j) => (j === i ? e.target.value : l)))} placeholder="https://…" aria-label={`Link ${i + 1}`} className={inputClass} />
                        <button type="button" aria-label={`Remove link ${i + 1}`} onClick={() => set("links", form.links.length > 1 ? form.links.filter((_, j) => j !== i) : [""])} className="rounded-lg p-2 text-gray-400 hover:bg-surface-muted hover:text-danger"><X size={15} /></button>
                      </div>
                    ))}
                  </div>
                  {form.links.length < MAX_LINKS && <button type="button" onClick={() => set("links", [...form.links, ""])} className="mt-2 flex items-center gap-1 text-sm font-medium text-accent"><Plus size={14} /> Add link</button>}
                </div>
              </div>

              {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" onClick={() => setForm(null)} className="rounded-full px-4 py-2 text-sm text-gray-500">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent disabled:opacity-60">{saving ? "Saving…" : editingId ? "Save changes" : "Add to list"}</button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      {!readOnly && <Fab label="Add a place" onClick={() => openAdd()} />}
    </motion.div>
  );
}

function Stat({ label, value, sub, bar, color, wide = false }: { label: string; value: React.ReactNode; sub: string; bar?: number; color?: string; wide?: boolean }) {
  return (
    <div className={`min-w-0 rounded-card bg-surface p-3.5 shadow-card sm:p-4 ${wide ? "max-xl:col-span-2" : ""}`}>
      <p className="truncate text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
      {bar !== undefined && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted"><div className="anim-grow h-full rounded-full" style={{ width: `${Math.max(bar * 100, bar > 0 ? 2 : 0)}%`, background: color }} /></div>}
      <p className="mt-1.5 text-xs text-muted">{sub}</p>
    </div>
  );
}

function Field({ label, wide, group, children }: { label: string; wide?: boolean; group?: boolean; children: React.ReactNode }) {
  // A group of buttons must not sit in a <label> (clicking the text would press the first button).
  if (group) return <div role="group" aria-label={label} className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}><span className="text-gray-500">{label}</span>{children}</div>;
  return <label className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}><span className="text-gray-500">{label}</span>{children}</label>;
}
