"use client";

import { useEffect, useState, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Plus, Trash2, Tag, Search, Sparkles, BookOpen } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { IconChip } from "@/components/ui/IconChip";

type Note = { id: string; title: string; content: string; tags: string[] };

const NOTION_TAG_COLORS = [
  { bg: "bg-[#e6e0f5] dark:bg-[#7b3ff2]/20", text: "text-[#7b3ff2] dark:text-[#d6b6f6]", dot: "bg-[#7b3ff2]" },
  { bg: "bg-[#ffe8d4] dark:bg-[#dd5b00]/20", text: "text-[#dd5b00] dark:text-[#ff9152]", dot: "bg-[#dd5b00]" },
  { bg: "bg-[#d9f3e1] dark:bg-[#1aae39]/20", text: "text-[#1aae39] dark:text-[#6ee7b7]", dot: "bg-[#1aae39]" },
  { bg: "bg-[#dcecfa] dark:bg-[#0075de]/20", text: "text-[#0075de] dark:text-[#70b5f9]", dot: "bg-[#0075de]" },
  { bg: "bg-[#fde0ec] dark:bg-[#ff64c8]/20", text: "text-[#d81b60] dark:text-[#f472b6]", dot: "bg-[#d81b60]" },
  { bg: "bg-[#fef7d6] dark:bg-[#f5d75e]/20", text: "text-[#b45309] dark:text-[#fbbf24]", dot: "bg-[#b45309]" },
];

function getTagStyle(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  const index = Math.abs(hash) % NOTION_TAG_COLORS.length;
  return NOTION_TAG_COLORS[index];
}

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [activeTag, setActiveTag] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  async function loadNotes() {
    setLoading(true);
    const response = await fetch("/api/notes");
    if (response.ok) setNotes(await response.json());
    setLoading(false);
  }

  useEffect(() => { 
    loadNotes(); 
  }, []);

  async function addNote(formData: FormData) {
    const rawTags = String(formData.get("tags") || "").split(",").map(t => t.trim()).filter(Boolean);
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        title: formData.get("title"), 
        content: formData.get("content"), 
        tags: rawTags 
      }),
    });
    if (response.ok) { 
      setShowForm(false); 
      loadNotes(); 
    }
  }

  async function deleteNote(id: string) {
    const response = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (response.ok) setNotes((current) => current.filter((note) => note.id !== id));
  }

  // Extract all unique tags
  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((note) => {
      note.tags.forEach((tag) => {
        if (tag.trim()) set.add(tag.trim());
      });
    });
    return Array.from(set).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      if (activeTag !== "ALL" && !note.tags.some(t => t.toLowerCase() === activeTag.toLowerCase())) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.tags.some(t => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [notes, activeTag, search]);

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconChip icon="notes" tint="yellow" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Notes & Ideas</h1>
              <span className="rounded-full border border-purple-500/20 bg-purple-500/10 px-2.5 py-0.5 text-xs font-mono font-medium text-purple-600 dark:text-purple-400">
                Notion Canvas
              </span>
            </div>
            <p className="text-sm text-gray-500">
              Distraction-free knowledge base with database property tags.
            </p>
          </div>
        </div>

        <button 
          onClick={() => setShowForm((current) => !current)} 
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5645d4] hover:bg-[#4534b3] px-4 py-2 text-sm font-medium text-white shadow-sm transition-all active:scale-95"
        >
          <Plus size={16} /> 
          New note
        </button>
      </div>

      {/* Notion Callout Box */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#e5e3df] bg-[#f8f5e8]/70 dark:border-white/10 dark:bg-amber-950/20 p-4 text-sm text-gray-700 dark:text-gray-300">
        <span className="text-lg">💡</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900 dark:text-gray-100">
            Quick Markdown & Categorization Canvas
          </p>
          <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
            Separate tags with commas to automatically assign Notion-style colorful property badges. Search across all notes, tags, and document bodies.
          </p>
        </div>
      </div>

      {/* Search and Tag Pill Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Tag pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveTag("ALL")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
              activeTag === "ALL"
                ? "bg-[#5645d4] text-white shadow-sm"
                : "bg-surface border border-border/60 text-gray-600 dark:text-gray-300 hover:bg-surface-muted"
            }`}
          >
            All ({notes.length})
          </button>
          {allTags.map((tag) => {
            const style = getTagStyle(tag);
            const isSelected = activeTag.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                onClick={() => setActiveTag(isSelected ? "ALL" : tag)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  isSelected
                    ? "ring-2 ring-[#5645d4] bg-surface shadow-sm font-semibold"
                    : `${style.bg} ${style.text} hover:opacity-85`
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {tag}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface px-3 py-1.5 text-xs text-gray-500 shadow-sm sm:w-64">
          <Search size={14} className="text-gray-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="w-full bg-transparent outline-none text-gray-900 dark:text-gray-100 placeholder:text-gray-400"
          />
        </div>
      </div>

      {/* Add Note Form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form 
            {...formSlide} 
            action={addNote} 
            className="overflow-hidden rounded-2xl border border-[#5645d4]/30 bg-surface p-6 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">New Knowledge Memo</h3>
              <span className="text-[11px] font-mono text-gray-400">Notion Workspace</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title" name="title" required placeholder="Design principles, Server architecture..." />
              <Field label="Tags (comma-separated)" name="tags" placeholder="work, ideas, docs, reference" />
              <label className="flex flex-col gap-1 text-xs md:col-span-2">
                <span className="font-medium text-gray-500 dark:text-gray-400">Content</span>
                <textarea 
                  name="content" 
                  required 
                  rows={5} 
                  placeholder="Capture raw ideas, snippets, or bullet points..." 
                  className="resize-y rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-[#5645d4] transition-colors" 
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button 
                type="button" 
                onClick={() => setShowForm(false)} 
                className="rounded-lg px-4 py-2 text-xs font-medium text-gray-500 hover:bg-surface-muted transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="rounded-lg bg-[#5645d4] px-4 py-2 text-xs font-medium text-white hover:bg-[#4534b3] transition-colors shadow-sm"
              >
                Save Note
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Notes Grid */}
      {loading ? (
        <Card tint="yellow">
          <div className="py-8 text-center font-mono text-xs text-gray-400">Loading knowledge canvas...</div>
        </Card>
      ) : filteredNotes.length === 0 ? (
        <EmptyNotes onAdd={() => setShowForm(true)} />
      ) : (
        <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredNotes.map((note) => {
            const wordCount = note.content.trim().split(/\s+/).filter(Boolean).length;
            const readMinutes = Math.max(1, Math.round(wordCount / 180));

            return (
              <motion.article 
                key={note.id} 
                variants={listItem} 
                {...cardHover} 
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-surface p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all hover:border-[#5645d4]/40"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f0eeec] dark:bg-white/10 text-gray-600 dark:text-gray-300">
                        <FileText size={15} />
                      </span>
                      <span className="text-[10px] font-mono text-gray-400">
                        {wordCount} words · {readMinutes}m read
                      </span>
                    </div>

                    <button 
                      aria-label={`Delete ${note.title}`} 
                      onClick={() => deleteNote(note.id)} 
                      className="text-gray-300 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 p-1"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                    {note.title}
                  </h2>

                  <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    {note.content}
                  </p>
                </div>

                {/* Notion Property Tags */}
                {note.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border/40 pt-3">
                    {note.tags.map((tag) => {
                      const style = getTagStyle(tag);
                      return (
                        <span 
                          key={tag} 
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${style.bg} ${style.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          {tag}
                        </span>
                      );
                    })}
                  </div>
                )}
              </motion.article>
            );
          })}
        </motion.div>
      )}
    </motion.div>
  );
}

function Field({ 
  label, 
  name, 
  required, 
  placeholder 
}: { 
  label: string; 
  name: string; 
  required?: boolean; 
  placeholder?: string 
}) { 
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <input 
        name={name} 
        required={required} 
        placeholder={placeholder} 
        className="rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-[#5645d4] transition-colors" 
      />
    </label>
  ); 
}

function EmptyNotes({ onAdd }: { onAdd: () => void }) { 
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center">
      <BookOpen className="mx-auto mb-3 text-[#5645d4] opacity-70" size={32} />
      <p className="text-base font-semibold text-gray-800 dark:text-gray-200">No notes found</p>
      <p className="mt-1 text-xs text-gray-400">Capture your first memo or adjust your tag filter.</p>
      <button 
        onClick={onAdd} 
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#5645d4] px-4 py-2 text-xs font-medium text-white hover:bg-[#4534b3] transition-colors shadow-sm"
      >
        <Plus size={14} /> Create note
      </button>
    </div>
  ); 
}
