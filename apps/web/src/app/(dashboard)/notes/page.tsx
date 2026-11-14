"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { NotebookPen, Pin, Search, Trash2 } from "@/components/icons/lucide";
import { localYmd } from "@/lib/taskDates";
import { groupOf, preview } from "@/lib/notesFormat";
import { NoteEditor, type Note } from "@/components/notes/NoteEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fab } from "@/components/ui/Fab";
import { LookBadge } from "@/components/ui/LookBadge";
import { dateLocale, hour12 } from "@/lib/displayState";

// Notes: Apple Notes look, Bear brain. Left: All Notes, Pinned, Recently Deleted and #tags with counts. Middle: notes
// grouped Pinned / Today / Previous 7 Days / Previous 30 Days / by month, with previews. Right: the editor (autosaves).

type View = { kind: "all" | "pinned" | "deleted" } | { kind: "tag"; tag: string };
const SEL_ROW = "bg-container font-semibold text-on-container";
const YELLOW_TEXT = "text-accent"; // Cashew: the accent, where Apple Notes used yellow

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");
  const [view, setView] = useState<View>({ kind: "all" });
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null); // just created: focus its title
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/notes");
    if (res.ok) setNotes(await res.json());
    setLoading(false);
  }, []);
  useEffect(() => { setToday(localYmd()); load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4000); return () => clearTimeout(t); }, [toast]);

  const live = notes.filter((n) => !n.deletedAt);
  const trash = notes.filter((n) => n.deletedAt);
  const tags = useMemo(() => { const m = new Map<string, number>(); live.forEach((n) => n.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [live]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inView = (view.kind === "deleted" ? trash : live).filter((n) => (view.kind === "pinned" ? n.pinned : view.kind === "tag" ? n.tags.includes(view.tag) : true))
    .filter((n) => words.every((w) => `${n.title} ${n.content} ${n.tags.map((t) => "#" + t).join(" ")}`.toLowerCase().includes(w)));
  const groups = useMemo(() => {
    if (!today) return [];
    const map = new Map<string, Note[]>();
    for (const n of inView) { const g = view.kind === "deleted" ? "Recently Deleted" : groupOf(n, today); map.set(g, [...(map.get(g) ?? []), n]); }
    return [...map];
  }, [inView, today, view.kind]);
  const open = notes.find((n) => n.id === openId) ?? null;
  useEffect(() => { if (!loading && (!open || !inView.some((n) => n.id === open.id))) setOpenId(inView[0]?.id ?? null); }, [loading, view, q]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- saving ----
  async function patch(id: string, data: Record<string, unknown>) {
    const res = await fetch(`/api/notes/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (!res.ok) return false;
    const saved: Note = await res.json();
    setNotes((cur) => cur.map((n) => (n.id === id ? saved : n)));
    return true;
  }
  async function create() {
    const res = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "New note", content: "", tags: view.kind === "tag" ? [view.tag] : [] }) });
    if (!res.ok) return setToast("Couldn't create a note.");
    const note: Note = await res.json();
    if (view.kind === "deleted" || view.kind === "pinned") setView({ kind: "all" });
    setQ(""); setNotes((cur) => [note, ...cur]); setOpenId(note.id); setFresh(note.id); setMobileOpen(true);
  }
  const pin = (n: Note) => patch(n.id, { pinned: !n.pinned });
  async function trashNote(n: Note) {
    if (await patch(n.id, { deleted: true })) { setToast(`"${n.title}" moved to Recently Deleted.`); setOpenId(null); setMobileOpen(false); }
  }
  async function restore(n: Note) {
    if (await patch(n.id, { deleted: false })) { setToast(`"${n.title}" restored.`); setView({ kind: "all" }); setOpenId(n.id); }
  }
  async function deleteForever(n: Note) {
    if (!window.confirm(`Delete "${n.title}" for good? This can't be undone.`)) return;
    const res = await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
    if (res.ok) { setNotes((cur) => cur.filter((x) => x.id !== n.id)); setOpenId(null); setMobileOpen(false); }
  }

  const item = (on: boolean) => `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm ${on ? SEL_ROW : "hover:bg-surface"}`;
  // Phones: the three folders as one segmented control; laptops keep them as a list.
  const folder = (on: boolean) => `${item(on)} max-lg:min-h-9 max-lg:flex-1 max-lg:justify-center max-lg:rounded-full ${on ? "max-lg:bg-surface max-lg:text-fg max-lg:shadow-sm" : "max-lg:hover:bg-transparent"}`;
  const pickView = (v: View) => { setView(v); setMobileOpen(false); };
  const when = (iso: string) => (iso.slice(0, 10) === today ? new Date(iso).toLocaleTimeString(dateLocale(), { hour12: hour12(),  hour: "2-digit", minute: "2-digit" }) : new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }));

  return (
    <div className="flex min-h-screen flex-col lg:h-[calc(100dvh-120px)] lg:min-h-0">
      <PageHeader title="Notes" />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Folders and #tags */}
      <aside className={`w-full shrink-0 px-4 pb-1 pt-3 lg:w-56 lg:overflow-y-auto lg:p-3 ${mobileOpen ? "max-lg:hidden" : ""}`}>
        <nav aria-label="Notes folders" className="flex flex-col gap-0.5 max-lg:flex-row max-lg:gap-1 max-lg:rounded-full max-lg:bg-surface-muted max-lg:p-1">
          <button type="button" className={folder(view.kind === "all")} onClick={() => pickView({ kind: "all" })}><NotebookPen size={15} className={`${YELLOW_TEXT} max-lg:hidden`} /><span className="lg:flex-1">All<span className="max-lg:hidden"> Notes</span></span><span className="text-xs text-muted">{live.length}</span></button>
          <button type="button" className={folder(view.kind === "pinned")} onClick={() => pickView({ kind: "pinned" })}><Pin size={15} className={`${YELLOW_TEXT} max-lg:hidden`} /><span className="lg:flex-1">Pinned</span><span className="text-xs text-muted">{live.filter((n) => n.pinned).length}</span></button>
          <button type="button" className={folder(view.kind === "deleted")} onClick={() => pickView({ kind: "deleted" })}><Trash2 size={15} className="text-muted max-lg:hidden" /><span className="lg:flex-1"><span className="max-lg:hidden">Recently </span>Deleted</span><span className="text-xs text-muted">{trash.length || ""}</span></button>
        </nav>
        {tags.length > 0 && <p className="mb-1 mt-4 px-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-gray-500">Tags</p>}
        <nav aria-label="Tags" className="flex flex-col gap-0.5 max-lg:flex-row max-lg:flex-wrap">
          {tags.map(([t, n]) => (
            <div key={t} className="flex items-center gap-1">
              <LookBadge kind="note-tag" lookKey={t} name={t} size={26} />
              <button type="button" className={item(view.kind === "tag" && view.tag === t)} onClick={() => pickView({ kind: "tag", tag: t })}>
                <span className="flex-1 truncate">{t}</span><span className="text-xs text-gray-500">{n}</span>
              </button>
            </div>
          ))}
        </nav>
      </aside>

      {/* Note list */}
      <section aria-label="Notes" className={`w-full shrink-0 pb-4 lg:w-80 lg:overflow-y-auto ${mobileOpen ? "max-lg:hidden" : ""}`}>
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-[var(--bg)] px-4 py-3 lg:px-3">
          <label className="flex h-11 flex-1 items-center gap-2 rounded-2xl bg-surface px-3.5 text-sm shadow-card">
            <Search size={16} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search notes" className="w-full !border-0 !bg-transparent !p-0 !shadow-none outline-none" />
          </label>
        </div>
        {loading || !today ? <p className="p-6 text-sm text-gray-500">Loading…</p>
          : groups.length === 0 ? (
            <p className="p-6 text-center text-sm text-gray-500">{q ? "No notes match." : view.kind === "deleted" ? "Nothing in Recently Deleted." : view.kind === "pinned" ? "Pin a note to keep it at the top." : "No notes yet. Start one with the pencil button."}</p>
          ) : groups.map(([name, list]) => (
            <div key={name} className="px-4 lg:px-3">
              <h2 className="px-1 pb-1.5 pt-3 text-xs font-bold uppercase tracking-[0.06em] text-muted">{name}</h2>
              <div className="overflow-hidden rounded-card bg-surface shadow-card">
              {list.map((n) => {
                const on = n.id === open?.id;
                return (
                  <button key={n.id} data-search-id={n.id} data-search-open type="button" onClick={() => { setOpenId(n.id); setFresh(null); setMobileOpen(true); }} aria-current={on || undefined}
                    className={`block w-full border-line px-4 py-3 text-left [&:not(:first-child)]:border-t ${on ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}>
                    <span className="block truncate text-[14.5px] font-semibold">{n.pinned && view.kind !== "deleted" && <Pin size={12} className="mr-1 inline -translate-y-px" />}{n.title}</span>
                    <span className={`line-clamp-2 text-[12.5px] leading-snug ${on ? "opacity-75" : "text-muted"}`}><b className={`mr-1.5 font-semibold ${on ? "" : "text-[var(--text)]"}`}>{when(n.updatedAt)}</b>{preview(n.content) || "No additional text"}</span>
                    {n.tags.length > 0 && <span className={`mt-0.5 block truncate text-[11.5px] ${on ? "opacity-70" : YELLOW_TEXT}`}>{n.tags.map((t) => "#" + t).join(" ")}</span>}
                  </button>
                );
              })}
              </div>
            </div>
          ))}
      </section>

      {/* Editor */}
      <main className={`min-w-0 flex-1 bg-surface lg:m-3 lg:overflow-y-auto lg:rounded-card lg:shadow-card ${mobileOpen ? "" : "max-lg:hidden"}`}>
        {open ? (
          <NoteEditor key={open.id} note={open} autoEdit={fresh === open.id} onSave={(p) => patch(open.id, p)} onPin={() => pin(open)} onTrash={() => trashNote(open)}
            onRestore={() => restore(open)} onDeleteForever={() => deleteForever(open)} onBack={() => setMobileOpen(false)} />
        ) : !loading && (
          <div className="grid h-full min-h-[300px] place-items-center p-10 text-center text-sm text-gray-500">
            <div><NotebookPen size={28} className={`mx-auto mb-2 ${YELLOW_TEXT}`} />Pick a note, or start a new one.<br />
              <button type="button" onClick={create} className={`mt-3 font-semibold hover:underline ${YELLOW_TEXT}`}>New note</button></div>
          </div>
        )}
      </main>
      </div>
      <Fab label="New note" onClick={create} spacer={false} />
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-4 py-2.5 text-sm">{toast}</div>}
    </div>
  );
}
