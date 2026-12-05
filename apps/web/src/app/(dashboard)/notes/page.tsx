"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ListChecks, NotebookPen, Pin, Plus, Search, Trash2 } from "@/components/icons/lucide";
import { localYmd } from "@/lib/taskDates";
import { blocks, preview } from "@/lib/notesFormat";
import { NoteEditor, type Note } from "@/components/notes/NoteEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { Fab } from "@/components/ui/Fab";
import { Sheet } from "@/components/ui/Sheet";
import { LookBadge } from "@/components/ui/LookBadge";
import { dateLocale, hour12 } from "@/lib/displayState";

// Notes in Sarvix's three columns (ADR 0024): on wide screens #tags at the left (All, Pinned, each #tag, Recently
// deleted), the open note in the middle, and the notes as a list at the right, pinned first. Smaller screens keep the
// tag pills, the list, and a note in a sheet. The editor autosaves; what a note holds and its routes are unchanged.

type Tab = "all" | "pinned" | "deleted" | `#${string}`;

// Three columns from 1024px; below that, the list and a sheet.
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null); // just created: focus its title
  const [toast, setToast] = useState("");
  const wide = useWide();

  const load = useCallback(async () => {
    const res = await fetch("/api/notes");
    if (res.ok) setNotes(await res.json());
    setLoading(false);
  }, []);
  useEffect(() => { setToday(localYmd()); load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4000); return () => clearTimeout(t); }, [toast]);

  const live = useMemo(() => notes.filter((n) => !n.deletedAt), [notes]);
  const trash = useMemo(() => notes.filter((n) => n.deletedAt), [notes]);
  const tags = useMemo(() => { const m = new Map<string, number>(); live.forEach((n) => n.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [live]);
  // A #tag that no note has any more (the last one was retagged or deleted) falls back to All.
  useEffect(() => { if (tab.startsWith("#") && !tags.some(([t]) => `#${t}` === tab)) setTab("all"); }, [tab, tags]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inTab = (tab === "deleted" ? trash : live).filter((n) => (tab === "pinned" ? n.pinned : tab.startsWith("#") ? n.tags.includes(tab.slice(1)) : true))
    .filter((n) => words.every((w) => `${n.title} ${n.content} ${n.tags.map((t) => "#" + t).join(" ")}`.toLowerCase().includes(w)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  // All and a #tag show pinned notes first, under their own heading.
  const split = tab === "all" || tab.startsWith("#");
  const pinned = split ? inTab.filter((n) => n.pinned) : [];
  const rest = split ? inTab.filter((n) => !n.pinned) : inTab;
  const ordered = [...pinned, ...rest];
  const open = notes.find((n) => n.id === openId) ?? null;
  // Wide screens always show a note in the middle: the first of the list when none is open or it left the list.
  const firstId = ordered[0]?.id ?? null;
  const openInList = ordered.some((n) => n.id === openId);
  useEffect(() => { if (wide && !openInList) setOpenId(firstId); }, [wide, openInList, firstId]);

  // ---- saving ----
  async function patch(id: string, data: Record<string, unknown>) {
    const res = await fetch(`/api/notes/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (!res.ok) return false;
    const saved: Note = await res.json();
    setNotes((cur) => cur.map((n) => (n.id === id ? saved : n)));
    return true;
  }
  async function create() {
    const res = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "New note", content: "", tags: tab.startsWith("#") ? [tab.slice(1)] : [] }) });
    if (!res.ok) return setToast("Couldn't create a note.");
    const note: Note = await res.json();
    if (tab === "deleted" || tab === "pinned") setTab("all");
    setQ(""); setNotes((cur) => [note, ...cur]); setOpenId(note.id); setFresh(note.id);
  }
  const pin = (n: Note) => patch(n.id, { pinned: !n.pinned });
  async function trashNote(n: Note) {
    if (await patch(n.id, { deleted: true })) { setToast(`"${n.title}" moved to Recently deleted.`); setOpenId(null); }
  }
  async function restore(n: Note) {
    if (await patch(n.id, { deleted: false })) { setToast(`"${n.title}" restored.`); setTab("all"); }
  }
  async function deleteForever(n: Note) {
    if (!window.confirm(`Delete "${n.title}" for good? This can't be undone.`)) return;
    const res = await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
    if (res.ok) { setNotes((cur) => cur.filter((x) => x.id !== n.id)); setOpenId(null); }
  }

  const when = (iso: string) => (iso.slice(0, 10) === today ? new Date(iso).toLocaleTimeString(dateLocale(), { hour12: hour12(), hour: "2-digit", minute: "2-digit" }) : new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }));
  const options = [
    { value: "all" as Tab, label: "All", count: live.length, icon: <NotebookPen size={15} /> },
    { value: "pinned" as Tab, label: "Pinned", count: live.filter((n) => n.pinned).length, icon: <Pin size={15} /> },
    ...tags.map(([t, n]) => ({ value: `#${t}` as Tab, label: `#${t}`, count: n, icon: <LookBadge kind="note-tag" lookKey={t} name={t} size={20} /> })),
    { value: "deleted" as Tab, label: "Recently deleted", count: trash.length, icon: <Trash2 size={15} /> },
  ];
  const openNote = (n: Note) => { setOpenId(n.id); setFresh(null); };

  // One note in the list: title and date, the first line, its #tags and checklist count.
  const row = (n: Note) => {
    const checks = blocks(n.content).filter((b) => b.kind === "check");
    const selected = wide && n.id === openId;
    return (
      <button key={n.id} type="button" data-search-id={n.id} data-search-open onClick={() => openNote(n)} aria-current={selected ? "true" : undefined}
        className={`grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 rounded-2xl px-3 py-3 text-start text-fg transition-colors ${selected ? "bg-surface-muted" : "hover:bg-surface-muted"}`}>
        <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold leading-snug">
          {n.pinned && tab !== "deleted" && <Pin size={13} className="shrink-0" aria-label="Pinned" />}
          <span className="truncate [font-family:var(--font-heading),var(--font-app)]">{n.title || "Untitled"}</span>
        </span>
        <span className="text-xs text-muted" suppressHydrationWarning>{tab === "deleted" && n.deletedAt ? `Deleted ${when(n.deletedAt)}` : when(n.updatedAt)}</span>
        <span className="col-span-2 truncate text-[13px] text-muted">{preview(n.content) || "No additional text"}</span>
        {(n.tags.length > 0 || checks.length > 0) && (
          <span className="col-span-2 mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {n.tags.slice(0, 3).map((t) => <span key={t} className={`max-w-[10rem] truncate rounded-full px-2 py-0.5 font-medium ${selected ? "bg-surface" : "bg-surface-muted"}`}>#{t}</span>)}
            {n.tags.length > 3 && <span className="font-medium" title={n.tags.slice(3).map((t) => "#" + t).join(" ")}>+{n.tags.length - 3}</span>}
            {checks.length > 0 && <span className="inline-flex items-center gap-1 tabular-nums"><ListChecks size={13} />{checks.filter((b) => b.checked).length}/{checks.length}</span>}
          </span>
        )}
      </button>
    );
  };

  const empty = (
    <div className="flex flex-col items-center gap-2 rounded-card bg-surface p-10 text-center text-sm text-muted">
      <NotebookPen size={28} className="text-accent" />
      {q ? <>No notes match “{q.trim()}”.<button type="button" onClick={() => setQ("")} className="font-semibold text-accent hover:underline">Clear the search</button></>
        : tab === "deleted" ? "Nothing in Recently deleted. Deleted notes stay here for 30 days."
        : tab === "pinned" ? "Pin a note to keep it at the top."
        : <>No notes yet. Start one; add #tags to group them.<button type="button" onClick={create} className="font-semibold text-accent hover:underline">New note</button></>}
    </div>
  );
  const list = loading || !today ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted">Loading…</p>
    : inTab.length === 0 ? empty
    : (
      <div className="flex flex-col gap-0.5 rounded-card bg-surface p-1.5">
        {pinned.length > 0 && <h2 className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Pinned</h2>}
        {pinned.map(row)}
        {pinned.length > 0 && rest.length > 0 && <h2 className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Notes</h2>}
        {rest.map(row)}
      </div>
    );
  const editor = (inline: boolean) => open && (
    <NoteEditor key={open.id} note={open} inline={inline} autoEdit={fresh === open.id} onSave={(p) => patch(open.id, p)} onPin={() => pin(open)} onTrash={() => trashNote(open)}
      onRestore={() => restore(open)} onDeleteForever={() => deleteForever(open)} onBack={() => setOpenId(null)} />
  );
  const search = (
    <label className="flex h-11 min-w-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm focus-within:border-fg lg:w-64">
      <Search size={16} className="shrink-0 text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="w-full !border-0 !bg-transparent !p-0 text-base !shadow-none outline-none lg:text-sm" />
    </label>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader title="Notes" subtitle={live.length ? `${live.length} ${live.length === 1 ? "note" : "notes"} · ${live.filter((n) => n.pinned).length} pinned` : undefined}
        actions={wide ? <>{search}<button type="button" onClick={create} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent"><Plus size={17} />New note</button></> : undefined} />

      {wide ? (
        <div className="grid grid-cols-[200px_minmax(0,1.45fr)_minmax(0,0.85fr)] items-start gap-5 px-6 pb-10 pt-4">
          {/* #tags */}
          <nav aria-label="Show" className="sticky top-4 flex max-h-[calc(100dvh-2rem)] flex-col gap-0.5 overflow-y-auto rounded-card bg-surface p-2.5 [scrollbar-width:thin]">
            {options.map((o, i) => (
              <div key={o.value}>
                {(i === 0 || i === 2 || o.value === "deleted") && (i !== 2 || tags.length > 0) && (
                  <p className="px-2.5 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{i === 0 ? "Notes" : o.value === "deleted" ? "More" : "Tags"}</p>
                )}
                <button type="button" onClick={() => setTab(o.value)} aria-current={tab === o.value ? "true" : undefined}
                  className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm ${tab === o.value ? "bg-[var(--btn-bg)] text-[var(--btn-fg)]" : "text-fg hover:bg-surface-muted"}`}>
                  <span className="grid w-5 shrink-0 place-items-center">{o.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  <span className="text-xs tabular-nums opacity-70">{o.count}</span>
                </button>
              </div>
            ))}
          </nav>
          {/* The open note */}
          <section aria-label="Note" className="min-h-[560px] rounded-card bg-surface">
            {open ? editor(true) : <div className="grid min-h-[560px] place-items-center p-10 text-center text-sm text-muted">{inTab.length ? "Pick a note from the list." : "No note open."}</div>}
          </section>
          {/* The notes */}
          <section aria-label="Notes" className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto [scrollbar-width:thin]">{list}</section>
        </div>
      ) : (
        <div className="flex flex-col gap-4 px-5 pb-28 pt-3 sm:px-8">
          <FilterPills<Tab> value={tab} onChange={setTab} options={options.map((o) => ({ value: o.value, label: o.count || o.value === "all" ? `${o.label} · ${o.count}` : o.label, icon: o.value === "all" ? undefined : o.icon }))} wrap />
          {search}
          {list}
        </div>
      )}

      {open && !wide && (
        <Sheet label={open.title || "Note"} onClose={() => setOpenId(null)} wide>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{editor(false)}</div>
        </Sheet>
      )}
      {!wide && <Fab label="New note" tone="inverse" onClick={create} spacer={false} />}
      {toast && <div role="status" className="fixed bottom-44 left-1/2 z-[70] md:bottom-6 -translate-x-1/2 rounded-full liquid-glass px-4 py-2.5 text-sm">{toast}</div>}
    </div>
  );
}
