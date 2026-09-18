"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Plus, Trash2, X } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";

type Note = { id: string; title: string; content: string; tags: string[] };

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function loadNotes() {
    setLoading(true);
    const response = await fetch("/api/notes");
    if (response.ok) setNotes(await response.json());
    setLoading(false);
  }

  useEffect(() => { loadNotes(); }, []);

  async function addNote(formData: FormData) {
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: formData.get("title"), content: formData.get("content"), tags: String(formData.get("tags") || "").split(",") }),
    });
    if (response.ok) { setShowForm(false); loadNotes(); }
  }

  async function deleteNote(id: string) {
    const response = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (response.ok) setNotes((current) => current.filter((note) => note.id !== id));
  }

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold">Notes</h1><p className="text-sm text-gray-500">Keep ideas, references, and small details close.</p></div>
        <button onClick={() => setShowForm((current) => !current)} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"><Plus size={16} /> New note</button>
      </div>

      <AnimatePresence initial={false}>{showForm && <motion.form {...formSlide} action={addNote} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6"><div className="grid gap-4 md:grid-cols-2"><Field label="Title" name="title" required placeholder="Note title" /><Field label="Tags" name="tags" placeholder="work, idea, reference" /><label className="flex flex-col gap-1 text-sm md:col-span-2"><span className="text-gray-500">Content</span><textarea name="content" required rows={5} placeholder="Write your note..." className="resize-y rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label></div><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button><button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white">Save note</button></div></motion.form>}</AnimatePresence>

      {loading ? <div className="rounded-card border border-surface-muted bg-surface p-8 text-center text-sm text-gray-500">Loading notes...</div> : notes.length === 0 ? <EmptyNotes onAdd={() => setShowForm(true)} /> : <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{notes.map((note) => <motion.article key={note.id} variants={listItem} {...cardHover} className="group rounded-card border border-surface-muted bg-surface p-5"><div className="mb-4 flex items-start justify-between gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-accent"><FileText size={17} /></span><button aria-label={`Delete ${note.title}`} onClick={() => deleteNote(note.id)} className="text-gray-300 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"><Trash2 size={16} /></button></div><h2 className="font-semibold">{note.title}</h2><p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-gray-500">{note.content}</p><div className="mt-4 flex flex-wrap gap-1.5">{note.tags.map((tag) => <span key={tag} className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] text-accent">{tag}</span>)}</div></motion.article>)}</motion.div>}
    </motion.div>
  );
}

function Field({ label, name, required, placeholder }: { label: string; name: string; required?: boolean; placeholder?: string }) { return <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">{label}</span><input name={name} required={required} placeholder={placeholder} className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label>; }
function EmptyNotes({ onAdd }: { onAdd: () => void }) { return <div className="rounded-card border border-dashed border-surface-muted bg-surface p-12 text-center"><FileText className="mx-auto mb-3 text-accent" size={28} /><p className="text-sm font-medium">No notes yet</p><button onClick={onAdd} className="mt-2 text-xs font-medium text-accent">Create your first note</button></div>; }
