"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { NotebookPen, Pin, Search, Trash2 } from "@/components/icons/lucide";
import { localYmd } from "@/lib/taskDates";
import { noteTint, preview } from "@/lib/notesFormat";
import { NoteEditor, type Note } from "@/components/notes/NoteEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { Fab } from "@/components/ui/Fab";
import { Sheet } from "@/components/ui/Sheet";
import { LookBadge } from "@/components/ui/LookBadge";
import { tintClasses } from "@/components/ui/Card";
import { dateLocale, hour12 } from "@/lib/displayState";

// Notes, in Cashflow's shape: tab pills (All, Pinned, each #tag, Recently deleted), a search, then the notes as cards in
// Cashew's tints (one per first #tag), pinned ones first. A card opens the note in a sheet; the editor autosaves.

type Tab = "all" | "pinned" | "deleted" | `#${string}`;

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null); // just created: focus its title
  const [toast, setToast] = useState("");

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
  const open = notes.find((n) => n.id === openId) ?? null;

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
    { value: "all" as Tab, label: `All · ${live.length}` },
    { value: "pinned" as Tab, label: `Pinned · ${live.filter((n) => n.pinned).length}`, icon: <Pin size={15} /> },
    ...tags.map(([t, n]) => ({ value: `#${t}` as Tab, label: `#${t} · ${n}`, icon: <LookBadge kind="note-tag" lookKey={t} name={t} size={20} /> })),
    { value: "deleted" as Tab, label: trash.length ? `Recently deleted · ${trash.length}` : "Recently deleted", icon: <Trash2 size={15} /> },
  ];

  const card = (n: Note) => {
    const tint = tab === "deleted" ? null : noteTint(n.tags);
    return (
      <button key={n.id} type="button" data-search-id={n.id} data-search-open onClick={() => { setOpenId(n.id); setFresh(null); }}
        className={`flex w-full flex-col gap-1.5 rounded-card p-4 text-left text-fg transition-transform active:scale-[0.98] motion-reduce:transition-none ${tint ? tintClasses[tint] : "bg-surface shadow-card"}`}>
        <span className="line-clamp-2 text-[15.5px] font-bold leading-snug">{n.title || "Untitled"}</span>
        <span className="line-clamp-4 text-[13px] leading-relaxed opacity-80">{preview(n.content) || "No additional text"}</span>
        <span className="mt-1 flex items-center justify-between gap-2 text-[11.5px] font-bold opacity-75">
          <span className="min-w-0 truncate">{n.tags.map((t) => "#" + t).join(" ")}</span>
          <span className="flex shrink-0 items-center gap-1" suppressHydrationWarning>{n.pinned && tab !== "deleted" && <Pin size={12} aria-label="Pinned" />}{tab === "deleted" && n.deletedAt ? `Deleted ${when(n.deletedAt)}` : when(n.updatedAt)}</span>
        </span>
      </button>
    );
  };
  // Rows, so newest-first reads across, the way a page is read.
  const grid = (list: Note[]) => <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map(card)}</div>;

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader title="Notes" />
      <div className="flex flex-col gap-4 px-5 pb-28 pt-3 sm:px-8">
        <FilterPills<Tab> value={tab} onChange={setTab} options={options} wrap />
        <label className="flex h-11 items-center gap-2 rounded-card bg-surface-muted px-4 text-sm">
          <Search size={16} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="w-full !border-0 !bg-transparent !p-0 text-base !shadow-none outline-none lg:text-sm" />
        </label>

        {loading || !today ? <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Loading…</p>
          : inTab.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">
              <NotebookPen size={28} className="text-accent" />
              {q ? <>No notes match “{q.trim()}”.<button type="button" onClick={() => setQ("")} className="font-semibold text-accent hover:underline">Clear the search</button></>
                : tab === "deleted" ? "Nothing in Recently deleted. Deleted notes stay here for 30 days."
                : tab === "pinned" ? "Pin a note to keep it at the top."
                : <>No notes yet. Tap + to start one; add #tags to group them.<button type="button" onClick={create} className="font-semibold text-accent hover:underline">New note</button></>}
            </div>
          ) : (
            <>
              {pinned.length > 0 && <h2 className="-mb-1 flex items-baseline justify-between px-1 text-base font-extrabold">Pinned<span className="text-xs font-semibold text-muted">{pinned.length}</span></h2>}
              {pinned.length > 0 && grid(pinned)}
              {pinned.length > 0 && rest.length > 0 && <h2 className="-mb-1 flex items-baseline justify-between px-1 text-base font-extrabold">Notes<span className="text-xs font-semibold text-muted">{rest.length}</span></h2>}
              {rest.length > 0 && grid(rest)}
            </>
          )}
      </div>

      {open && (
        <Sheet label={open.title || "Note"} onClose={() => setOpenId(null)} wide>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <NoteEditor key={open.id} note={open} autoEdit={fresh === open.id} onSave={(p) => patch(open.id, p)} onPin={() => pin(open)} onTrash={() => trashNote(open)}
              onRestore={() => restore(open)} onDeleteForever={() => deleteForever(open)} onBack={() => setOpenId(null)} />
          </div>
        </Sheet>
      )}
      <Fab label="New note" tone="inverse" onClick={create} spacer={false} />
      {toast && <div role="status" className="fixed bottom-44 left-1/2 z-[70] md:bottom-6 -translate-x-1/2 rounded-full liquid-glass px-4 py-2.5 text-sm">{toast}</div>}
    </div>
  );
}
