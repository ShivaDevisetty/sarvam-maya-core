"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, Plus, RotateCcw, Trash2 } from "@/components/icons/lucide";
import { MAX_LABEL, MAX_SECTIONS, navLabel, type NavLayout } from "@/components/sidebar/navLayout";
import { MacCard } from "./MacControls";

type Section = NavLayout["sections"][number];

// Settings > Preferences > Sidebar: rename, reorder and regroup the sidebar's modules for this account. The first group
// has no heading (Home lives there by default). Saved in User.preferences.sidebar; Reset goes back to the app's own.
export function SidebarEditor() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[] | null>(null);
  const [custom, setCustom] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    fetch("/api/preferences/sidebar").then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (data) { setSections(data.layout.sections); setCustom(data.custom); } else setStatus("Could not load the sidebar.");
    }).catch(() => setStatus("Could not load the sidebar."));
  }, []);

  if (!sections) return <MacCard title="Sidebar" description="Rename, reorder and regroup the modules in the sidebar."><p className="p-4 text-sm text-muted">{status || "Loading..."}</p></MacCard>;

  const update = (next: Section[]) => { setSections(next); setStatus(""); };
  const swap = <T,>(list: T[], a: number, b: number) => { const copy = [...list]; [copy[a], copy[b]] = [copy[b], copy[a]]; return copy; };
  const moveItem = (from: number, index: number, step: -1 | 1) =>
    update(sections.map((s, i) => (i === from ? { ...s, items: swap(s.items, index, index + step) } : s)));
  const moveToSection = (from: number, id: string, to: number) =>
    update(sections.map((s, i) => (i === from ? { ...s, items: s.items.filter((x) => x !== id) } : i === to ? { ...s, items: [...s.items, id] } : s)));

  async function send(method: "PUT" | "DELETE") {
    setStatus("Saving...");
    const response = await fetch("/api/preferences/sidebar", { method, headers: { "Content-Type": "application/json" }, body: method === "PUT" ? JSON.stringify({ sections }) : undefined }).catch(() => null);
    const data = response?.ok ? await response.json() : null;
    if (!data) { setStatus("Could not save. Try again."); return; }
    setSections(data.layout.sections); setCustom(data.custom);
    setStatus(method === "PUT" ? "Sidebar saved" : "Sidebar reset");
    router.refresh(); // the layout reads the new groups on the server
  }

  const iconButton = "grid h-9 w-9 place-items-center rounded-full text-fg hover:bg-surface-strong disabled:opacity-30";
  return (
    <MacCard title="Sidebar" description="Rename, reorder and regroup the modules in the sidebar. Changes apply to this account only.">
      <div className="flex flex-col gap-4 p-4">
        {sections.map((section, si) => (
          <div key={si} className="rounded-2xl bg-surface-muted p-3">
            <div className="mb-2 flex items-center gap-2">
              {si === 0 ? (
                <span className="flex-1 px-2 text-sm font-semibold text-muted">Top (no heading)</span>
              ) : (
                <input value={section.label} maxLength={MAX_LABEL} aria-label={`Group ${si} name`} placeholder="Group name"
                  onChange={(e) => update(sections.map((s, i) => (i === si ? { ...s, label: e.target.value } : s)))}
                  className="min-w-0 flex-1 rounded-[15px] bg-surface px-4 py-2.5 text-base font-semibold text-fg outline-none focus:ring-2 focus:ring-accent" />
              )}
              {si > 0 && (
                <>
                  <button type="button" disabled={si === 1} onClick={() => update(swap(sections, si, si - 1))} aria-label={`Move group ${section.label || si} up`} className={iconButton}><ArrowLeft size={18} className="rotate-90" /></button>
                  <button type="button" disabled={si === sections.length - 1} onClick={() => update(swap(sections, si, si + 1))} aria-label={`Move group ${section.label || si} down`} className={iconButton}><ArrowLeft size={18} className="-rotate-90" /></button>
                  <button type="button" disabled={section.items.length > 0} onClick={() => update(sections.filter((_, i) => i !== si))} aria-label={`Delete group ${section.label || si}`} title={section.items.length ? "Move its modules out first" : "Delete group"} className={iconButton}><Trash2 size={18} /></button>
                </>
              )}
            </div>
            {section.items.length === 0 && <p className="px-2 py-1 text-sm text-muted">Empty: this group is hidden until a module is moved here.</p>}
            {section.items.map((id, ii) => (
              <div key={id} className="flex items-center gap-1 rounded-xl px-2 py-1.5 hover:bg-surface">
                <span className="flex-1 truncate text-[15px]">{navLabel(id)}</span>
                <button type="button" disabled={ii === 0} onClick={() => moveItem(si, ii, -1)} aria-label={`Move ${navLabel(id)} up`} className={iconButton}><ArrowLeft size={18} className="rotate-90" /></button>
                <button type="button" disabled={ii === section.items.length - 1} onClick={() => moveItem(si, ii, 1)} aria-label={`Move ${navLabel(id)} down`} className={iconButton}><ArrowLeft size={18} className="-rotate-90" /></button>
                <label className="relative">
                  <span className="sr-only">Move {navLabel(id)} to group</span>
                  <select value={si} onChange={(e) => moveToSection(si, id, Number(e.target.value))} className="appearance-none rounded-full bg-surface py-2 pl-3 pr-8 text-sm text-fg outline-none focus:ring-2 focus:ring-accent">
                    {sections.map((s, i) => <option key={i} value={i}>{i === 0 ? "Top" : s.label || `Group ${i}`}</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                </label>
              </div>
            ))}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={sections.length >= MAX_SECTIONS} onClick={() => update([...sections, { label: "New group", items: [] }])} className="flex items-center gap-1.5 rounded-full bg-surface-muted px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><Plus size={18} /> Add group</button>
          <button type="button" disabled={!custom} onClick={() => send("DELETE")} className="flex items-center gap-1.5 rounded-full bg-surface-muted px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><RotateCcw size={18} /> Reset</button>
          <button type="button" onClick={() => send("PUT")} className="ml-auto rounded-full bg-accent px-6 py-2.5 text-sm font-semibold">Save sidebar</button>
        </div>
        {status && <p role="status" className="text-sm text-muted">{status}</p>}
      </div>
    </MacCard>
  );
}
