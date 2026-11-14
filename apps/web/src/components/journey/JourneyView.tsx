"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { FilterPills } from "@/components/ui/FilterPills";
import { Segmented } from "@/components/ui/Segmented";
import { useDisplay } from "@/components/DisplayProvider";
import { formatAmount } from "@/lib/display";
import { percent } from "@/lib/displayState";
import { byTimeline, categoryOf, horizonOf, inTab, METRICS, progressOf, resumeOf, STATUSES, TABS, yearsOf, type LandmarkId, type Tab } from "@/lib/journey";
import { MilestoneForm } from "./MilestoneForm";
import { LandmarkListSheet, LandmarkSheet, RealmMap } from "./RealmMap";

export type Milestone = {
  id: string; title: string; category: string; subCategory: string | null; year: string; status: string; institutionOrOrg: string | null;
  location: string | null; description: string; metrics: Record<string, number | string> | null; skillsOrTags: string[];
  driveFileId: string | null; driveFileName: string | null; sortOrder: number; realmCoordinates: { x: number; y: number; biome: string } | null;
};

type View = "realm" | "chronicles";
const VIEW_KEY = "journey.view";

// The hero's atmosphere, from the scheme's own tokens so every accent and dark mode still works (DESIGN.md, My Journey).
const ATMOSPHERES = {
  dawn: { label: "Dawn", className: "bg-tint-peach text-fg" },
  day: { label: "Day", className: "bg-tint-yellow text-fg" },
  twilight: { label: "Twilight", className: "bg-on-container text-container dark:bg-container dark:text-on-container" },
} as const;
type Atmosphere = keyof typeof ATMOSPHERES;
const ATMOSPHERE_KEY = "journey.atmosphere";

const subLabel = (m: Milestone) => categoryOf(m.category)?.subs.find((s) => s.value === m.subCategory)?.label;
const statusLabel = (value: string) => STATUSES.find((s) => s.value === value)?.label ?? value;

// My Journey: the whole life story, from first school to the next horizon, as the Living Realm (a map) or the
// Chronicles (tabs and a resume). Every milestone belongs to the signed-in account only.
export function JourneyView({ name }: { name: string }) {
  const [milestones, setMilestones] = useState<Milestone[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [atmosphere, setAtmosphere] = useState<Atmosphere>("dawn");
  const [editing, setEditing] = useState<Milestone | "new" | null>(null);
  const [toast, setToast] = useState("");
  const [view, setView] = useState<View>("realm");
  const [landmark, setLandmark] = useState<Milestone | null>(null);
  const [area, setArea] = useState<LandmarkId | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/profile/journey").catch(() => null);
    if (!res?.ok) { setLoadError("Couldn't load your journey. Reload to try again."); return; }
    setMilestones(((await res.json()) as { milestones: Milestone[] }).milestones);
    setLoadError("");
  }, []);
  useEffect(() => {
    load();
    try {
      const saved = localStorage.getItem(ATMOSPHERE_KEY); if (saved && saved in ATMOSPHERES) setAtmosphere(saved as Atmosphere);
      const savedView = localStorage.getItem(VIEW_KEY); if (savedView === "realm" || savedView === "chronicles") setView(savedView);
    } catch { /* private mode */ }
    // A search result (?open=<id>) is found on the timeline.
    if (new URLSearchParams(window.location.search).get("open")) { setView("chronicles"); setTab("all"); }
  }, [load]);
  const chooseView = (value: View) => { setView(value); try { localStorage.setItem(VIEW_KEY, value); } catch { /* private mode */ } };
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(""), 3500); return () => window.clearTimeout(t); }, [toast]);
  const chooseAtmosphere = (value: Atmosphere) => { setAtmosphere(value); try { localStorage.setItem(ATMOSPHERE_KEY, value); } catch { /* private mode */ } };

  const timeline = useMemo(() => byTimeline(milestones ?? []), [milestones]);
  const shown = timeline.filter((m) => inTab(tab, m));
  const years = timeline.map((m) => yearsOf(m.year)).filter((y): y is { from: number; to: number } => !!y);
  const span = years.length ? `${Math.min(...years.map((y) => y.from))}–${Math.max(...years.map((y) => y.to))}` : "—";
  const finish = (text: string) => { setEditing(null); setLandmark(null); setToast(text); load(); };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-5 sm:p-8">
      <section className={`flex flex-col gap-4 rounded-3xl border border-line p-6 transition-colors ${ATMOSPHERES[atmosphere].className}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="brand-tagline text-lg">Every chapter, from first school to the next horizon</p>
            <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div><dt className="opacity-80">Chapters</dt><dd className="text-2xl font-bold tabular-nums">{milestones?.length ?? "…"}</dd></div>
              <div><dt className="opacity-80">Years</dt><dd className="text-2xl font-bold tabular-nums">{span}</dd></div>
              <div><dt className="opacity-80">In progress</dt><dd className="text-2xl font-bold tabular-nums">{timeline.filter((m) => m.status === "IN_PROGRESS").length}</dd></div>
              <div><dt className="opacity-80">Horizons</dt><dd className="text-2xl font-bold tabular-nums">{timeline.filter((m) => inTab("horizons", m)).length}</dd></div>
            </dl>
          </div>
          <button type="button" onClick={() => setEditing("new")} className="flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">
            <AppIcon name="add" size={18} />Add milestone or asset goal
          </button>
        </div>
        <div className="max-w-xs">
          <Segmented label="Atmosphere" value={atmosphere} onChange={chooseAtmosphere} options={(Object.keys(ATMOSPHERES) as Atmosphere[]).map((value) => ({ value, label: ATMOSPHERES[value].label }))} />
        </div>
      </section>

      <div className="max-w-sm">
        <Segmented label="View" value={view} onChange={chooseView} options={[{ value: "realm", label: "The Living Realm" }, { value: "chronicles", label: "Chronicles" }]} />
      </div>

      {milestones && view === "realm" && (
        <>
          <RealmMap milestones={milestones} atmosphere={atmosphere} onOpen={setLandmark} onOpenLandmark={setArea} />
          <p className="text-xs text-muted">Click a landmark or its pill for the story behind it. A pill shows the landmark&apos;s current milestone and, for a goal, its progress.</p>
        </>
      )}
      {view === "chronicles" && <FilterPills options={TABS.map((t) => ({ value: t.value, label: t.label }))} value={tab} onChange={setTab} />}

      {loadError && <p role="alert" className="rounded-card bg-danger/10 px-4 py-3 text-sm text-danger">{loadError}</p>}
      {!milestones && !loadError && <p className="text-sm text-muted">Loading your journey…</p>}
      {milestones && milestones.length === 0 && (
        <div className="rounded-3xl border border-line bg-surface p-8 text-center">
          <AppIcon name="journey" size={36} className="mx-auto text-accent" />
          <p className="mt-3 text-lg font-semibold">Your journey starts here</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Add your first school, a degree, a job, a dream home or the gold you're saving towards. Each one becomes a chapter.</p>
        </div>
      )}
      {view === "chronicles" && milestones && milestones.length > 0 && shown.length === 0 && tab !== "resume" && <p className="text-sm text-muted">Nothing in this part of your journey yet.</p>}

      {view === "chronicles" && milestones && tab === "horizons" && <Horizons list={shown} onEdit={setEditing} />}
      {view === "chronicles" && milestones && tab === "assets" && <div className="grid gap-4 sm:grid-cols-2">{shown.map((m) => <MilestoneCard key={m.id} m={m} onEdit={setEditing} />)}</div>}
      {view === "chronicles" && milestones && tab === "resume" && <Resume name={name} list={timeline} />}
      {view === "chronicles" && milestones && !["horizons", "assets", "resume"].includes(tab) && shown.length > 0 && (
        <ol className="relative flex flex-col gap-4 border-l-2 border-line pl-6">
          {shown.map((m) => (
            <li key={m.id} data-search-id={m.id} className="relative">
              <span aria-hidden className="absolute -left-[33px] top-5 h-4 w-4 rounded-full border-4 border-surface bg-accent" />
              <MilestoneCard m={m} onEdit={setEditing} />
            </li>
          ))}
        </ol>
      )}

      {area && milestones && <LandmarkListSheet landmark={area} milestones={milestones} onOpen={(m) => { setArea(null); setLandmark(m); }} onClose={() => setArea(null)} />}
      {landmark && <LandmarkSheet key={landmark.id} m={landmark} onEdit={() => { setEditing(landmark); setLandmark(null); }} onSaved={finish} onClose={() => setLandmark(null)} />}
      {editing && <MilestoneForm milestone={editing === "new" ? null : editing} onSaved={finish} onDeleted={() => finish("Milestone deleted.")} onClose={() => setEditing(null)} />}
      {toast && <p role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-fg px-4 py-2 text-sm text-surface shadow-lg md:bottom-6">{toast}</p>}
    </div>
  );
}

function MilestoneCard({ m, onEdit }: { m: Milestone; onEdit: (m: Milestone) => void }) {
  const display = useDisplay();
  const progress = progressOf(m);
  const fields = m.subCategory ? METRICS[m.subCategory]?.fields ?? [] : [];
  const value = (v: number | string, unit?: string) => (typeof v === "number" ? formatAmount(v, "", display, { decimals: Number.isInteger(v) ? 0 : 1 }) : v) + (unit ? ` ${unit}` : "");
  return (
    <article className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-md">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-container px-2.5 py-0.5 font-semibold text-on-container">{subLabel(m) ?? categoryOf(m.category)?.label}</span>
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-fg">{statusLabel(m.status)}</span>
        <span className="ml-auto font-semibold tabular-nums text-muted">{m.year}</span>
      </div>
      <h3 className="text-base font-semibold leading-snug">{m.title}</h3>
      {(m.institutionOrOrg || m.location) && <p className="text-sm text-muted">{[m.institutionOrOrg, m.location].filter(Boolean).join(" · ")}</p>}
      {m.description && <p className="line-clamp-4 whitespace-pre-line text-sm">{m.description}</p>}
      {progress && (
        <div>
          <div className="flex justify-between text-xs text-muted"><span>{value(progress.current, METRICS[m.subCategory!]?.unit)} of {value(progress.target, METRICS[m.subCategory!]?.unit)}</span><span className="font-semibold text-fg">{percent(progress.ratio)}</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-strong"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress.ratio * 100}%` }} /></div>
        </div>
      )}
      {fields.some((f) => m.metrics?.[f.key] !== undefined && !METRICS[m.subCategory!]?.progress?.includes(f.key)) && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {fields.filter((f) => m.metrics?.[f.key] !== undefined && !METRICS[m.subCategory!]?.progress?.includes(f.key)).map((f) => (
            <div key={f.key}><dt className="inline text-muted">{f.label}: </dt><dd className="inline font-medium">{value(m.metrics![f.key], f.unit)}</dd></div>
          ))}
        </dl>
      )}
      {m.skillsOrTags.length > 0 && <div className="flex flex-wrap gap-1.5">{m.skillsOrTags.map((t) => <span key={t} className="rounded-full bg-surface-muted px-2 py-0.5 text-xs">{t}</span>)}</div>}
      <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
        {m.driveFileId && <a href={`/api/files/${m.driveFileId}?inline=1`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 font-medium text-accent hover:underline"><AppIcon name="document" size={16} />{m.driveFileName ?? "Attached file"}</a>}
        <button type="button" onClick={() => onEdit(m)} className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 font-medium hover:bg-surface-muted"><AppIcon name="edit" size={16} />Edit</button>
      </div>
    </article>
  );
}

// Future horizons in three bands, by the last year each one reaches.
function Horizons({ list, onEdit }: { list: Milestone[]; onEdit: (m: Milestone) => void }) {
  const now = new Date().getFullYear();
  const bands = [["1-year", "Within a year"], ["3-year", "In 1 to 3 years"], ["10-year", "In 3 to 10 years and beyond"]] as const;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {bands.map(([key, label]) => (
        <section key={key} className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{label}</h2>
          {list.filter((m) => horizonOf(m.year, now) === key).map((m) => <MilestoneCard key={m.id} m={m} onEdit={onEdit} />)}
        </section>
      ))}
    </div>
  );
}

// A clean CV from the milestones, ready to print or save as PDF (the print styles show only this, globals.css).
function Resume({ name, list }: { name: string; list: Milestone[] }) {
  const r = resumeOf(list);
  const block = (title: string, items: Milestone[]) => items.length > 0 && (
    <section className="flex flex-col gap-3">
      <h2 className="border-b border-line pb-1 text-sm font-bold uppercase tracking-wider">{title}</h2>
      {items.map((m) => (
        <div key={m.id} className="break-inside-avoid">
          <div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{m.title}</p><p className="tabular-nums text-muted">{m.year}</p></div>
          {(m.institutionOrOrg || m.location) && <p className="text-sm text-muted">{[m.institutionOrOrg, m.location].filter(Boolean).join(" · ")}</p>}
          {m.description && <p className="mt-1 whitespace-pre-line text-sm">{m.description}</p>}
        </div>
      ))}
    </section>
  );
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={() => window.print()} className="flex items-center gap-2 self-end rounded-full bg-surface-muted px-4 py-2 text-sm font-medium print:hidden"><AppIcon name="download" size={16} />Print or save as PDF</button>
      <article className="journey-resume flex flex-col gap-6 rounded-3xl border border-line bg-surface p-8">
        <header><h1 className="text-3xl font-bold">{name}</h1></header>
        {block("Experience", r.experience)}
        {block("Education", r.education)}
        {block("Achievements", r.achievements)}
        {r.skills.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="border-b border-line pb-1 text-sm font-bold uppercase tracking-wider">Skills</h2>
            <p className="text-sm">{r.skills.join(" · ")}</p>
          </section>
        )}
        {!r.experience.length && !r.education.length && !r.achievements.length && <p className="text-sm text-muted">Add education, career or achievement milestones and they appear here as a resume.</p>}
      </article>
    </div>
  );
}
