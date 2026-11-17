"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Check, Heart, Images, Link2, MapPin, Plus, Search, Sparkles, X } from "@/components/icons/lucide";
import { listContainer, listItem, pageEnter } from "@/lib/motion";
import { CATEGORIES, cleanLink, MAX_LINKS, STATUS, STATUSES, type TripDto, type TripStatus } from "@/lib/trips";
import { DestinationCard } from "@/components/trips/DestinationCard";
import { TripSheet } from "@/components/trips/TripSheet";
import { DestinationPicker } from "@/components/trips/DestinationPicker";
import { TripPlannerCard } from "@/components/trips/TripPlannerCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fab } from "@/components/ui/Fab";
import { FilterPills } from "@/components/ui/FilterPills";

// Leaflet touches window, so it only loads in the browser.
const TripMap = dynamic(() => import("@/components/trips/TripMap"), { ssr: false, loading: () => <div className="h-[min(440px,55vh)] min-h-72 w-full animate-pulse rounded-card bg-surface" /> });

// Travel in Cashflow's shape (Postcards): the tabs, the big map on the first, then postcards; a place opens as a sheet.
type Filter = "all" | TripStatus | "favorite";
const GROUPS: { status: TripStatus; label: string }[] = [{ status: "planned", label: "Planned" }, { status: "dream", label: "Dreams" }, { status: "visited", label: "Been there" }];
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
  const [focus, setFocus] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null); // the place whose sheet is open
  const [finding, setFinding] = useState(false); // "Find a place": the destination search above the map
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

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = trips.filter((t) =>
      (filter === "all" || (filter === "favorite" ? t.favorite : t.status === filter)) &&
      (!category || t.category === category) &&
      (!q || [t.destination, t.title, t.country, t.notes, t.category].some((v) => v?.toLowerCase().includes(q))));
    return rows; // API order: must-see first, then A-Z
  }, [trips, filter, category, query]);

  const openedTrip = opened ? trips.find((t) => t.id === opened) : undefined;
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
    if (response.ok) { setTrips((current) => current.filter((item) => item.id !== trip.id)); setOpened(null); }
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col">
      <PageHeader
        title="Travel"
        subtitle="Your bucket list: places to see in this lifetime. Click the map to drop a pin, or add one by name."
        actions={readOnly ? undefined : (
          <div className="flex items-center gap-2 max-md:hidden">
            <button type="button" aria-expanded={finding} onClick={() => setFinding((v) => !v)} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[13px] font-bold"><Search size={15} /> Find a place</button>
            <button type="button" onClick={() => openAdd()} className="inline-flex h-10 items-center rounded-xl bg-fg px-4 text-[13px] font-bold text-[var(--bg)]">Add place</button>
          </div>
        )}
      />
      <div className="flex flex-col gap-5 p-5 sm:p-8">

      <FilterPills<Filter> value={filter} onChange={setFilter} wrap options={[
        { value: "all", label: "Postcards", icon: <Images size={14} /> },
        { value: "dream", label: `Dream · ${count("dream")}`, icon: <Sparkles size={14} /> },
        { value: "planned", label: `Planned · ${count("planned")}`, icon: <CalendarDays size={14} /> },
        { value: "visited", label: `Visited · ${count("visited")}`, icon: <Check size={14} /> },
        { value: "favorite", label: `Must see · ${count("favorite")}`, icon: <Heart size={14} /> },
      ]} />

      {!readOnly && finding && (
        <TripPlannerCard
          onPlanTrip={(dest) => {
            const primaryName = dest.displayName.split(",")[0]?.trim() || dest.displayName;
            setFinding(false);
            openAdd({
              destination: primaryName,
              country: dest.country ?? "",
              lat: dest.lat,
              lng: dest.lng,
            });
          }}
        />
      )}

      {filter === "all" && (
        <div className="relative isolate">
          <TripMap trips={trips} focus={focus} onPick={readOnly ? undefined : pickOnMap} onSelect={(id) => { setFocus(id); setOpened(id); }} />
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-xl liquid-glass px-3 py-1.5 text-xs">
            {STATUSES.map((s) => <span key={s} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[s].pin }} />{STATUS[s].label}</span>)}
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-fg" />Must see</span>
          </div>
          {locating && <div className="absolute inset-x-0 top-3 z-[400] mx-auto w-fit rounded-full liquid-glass px-3 py-1.5 text-xs font-medium">Finding that place…</div>}
        </div>
      )}

      {/* Search and the kind of place */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[15px] bg-surface px-3 text-sm shadow-card">
            <Search size={15} className="text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search places, countries, notes…" aria-label="Search places" className="min-w-0 flex-1 bg-transparent outline-none" />
          </label>
          {!readOnly && <button type="button" aria-expanded={finding} onClick={() => setFinding((v) => !v)} className="h-11 shrink-0 rounded-[15px] bg-surface px-3 text-[13px] font-bold shadow-card md:hidden">Find a place</button>}
        </div>
        <FilterPills<string> value={category} onChange={setCategory}
          options={[{ value: "", label: "All kinds" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
      </div>

      {loading ? (
        <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading your bucket list…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center shadow-card">
          <Sparkles className="mx-auto mb-3 text-accent" size={28} />
          <p className="font-medium">{trips.length === 0 ? "Where do you dream of going?" : "Nothing matches these filters"}</p>
          {trips.length === 0 && !readOnly && <p className="mt-1 text-sm text-muted">Click anywhere on the map, or <button onClick={() => openAdd()} className="font-medium text-accent">add a place by name</button>.</p>}
        </div>
      ) : (
        (filter === "all" ? GROUPS.map((g) => ({ ...g, rows: shown.filter((t) => t.status === g.status) })).filter((g) => g.rows.length) : [{ status: null, label: "", rows: shown }]).map((g) => (
          <section key={g.status ?? "shown"} aria-label={g.label || undefined} className="flex flex-col gap-3">
            {g.status && (
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[g.status].pin }} />{g.label}
                <span className="text-sm font-semibold text-muted">{g.rows.length}</span>
              </h2>
            )}
            <motion.div key={filter} variants={listContainer} initial="initial" animate="animate" className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {g.rows.map((trip) => (
                <motion.div key={trip.id} data-search-id={trip.id} variants={listItem}>
                  <DestinationCard trip={trip} readOnly={readOnly} selected={focus === trip.id} onOpen={() => { setFocus(trip.id); setOpened(trip.id); }} onPatch={(data) => patch(trip, data)} />
                </motion.div>
              ))}
            </motion.div>
          </section>
        ))
      )}

      {openedTrip && (
        <TripSheet trip={openedTrip} readOnly={readOnly} onClose={() => setOpened(null)} onPatch={(data) => patch(openedTrip, data)}
          onEdit={() => { setOpened(null); openEdit(openedTrip); }} onDelete={() => remove(openedTrip)} onRetry={() => request("PATCH", { id: openedTrip.id, retryLocation: true }).then(load)} />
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
      {!readOnly && <Fab label="Add a place" tone="inverse" onClick={() => openAdd()} />}
    </motion.div>
  );
}

function Field({ label, wide, group, children }: { label: string; wide?: boolean; group?: boolean; children: React.ReactNode }) {
  // A group of buttons must not sit in a <label> (clicking the text would press the first button).
  if (group) return <div role="group" aria-label={label} className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}><span className="text-gray-500">{label}</span>{children}</div>;
  return <label className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""}`}><span className="text-gray-500">{label}</span>{children}</label>;
}
