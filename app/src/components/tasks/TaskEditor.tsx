"use client";

import { useEffect, useState } from "react";
import { Loader2, Star, Trash2, X } from "lucide-react";

export type Task = { id: string; title: string; notes: string | null; list: string; dueDate: string | null; completed: boolean; important: boolean };
export type TaskFields = { title: string; notes: string; list: string; dueDate: string | null; important: boolean; completed: boolean };

const INPUT = "w-full rounded-xl border border-surface-muted bg-surface-muted px-3 py-2 text-sm outline-none focus:border-accent";

// Edit one task: title, notes, due date, list, important, done. Nothing is saved until Save; Escape closes.
export function TaskEditor({ task, lists, onSave, onDelete, onClose }: {
  task: Task; lists: string[]; onSave: (fields: TaskFields) => Promise<string | null>; onDelete: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState<TaskFields>({ title: task.title, notes: task.notes ?? "", list: task.list, dueDate: task.dueDate?.slice(0, 10) ?? null, important: task.important, completed: task.completed });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<TaskFields>) => setForm((f) => ({ ...f, ...patch }));
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [onClose]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return setError("Give the task a title.");
    setBusy(true); setError("");
    const problem = await onSave({ ...form, title: form.title.trim(), list: form.list.trim() || "Tasks" });
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-label={`Edit ${task.title}`} className="flex w-full max-w-lg flex-col gap-3 rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Edit task</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="hit grid h-8 w-8 place-items-center rounded-full text-gray-500 hover:bg-surface-muted"><X size={18} /></button>
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">Title
          <input className={INPUT} value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} autoFocus />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">Notes
          <textarea className={INPUT} rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">Due
            <span className="flex gap-2">
              <input className={INPUT} type="date" value={form.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value || null })} />
              {form.dueDate && <button type="button" onClick={() => set({ dueDate: null })} className="shrink-0 rounded-xl px-2 text-xs text-gray-500 hover:bg-surface-muted">Clear</button>}
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">List
            <input className={INPUT} list="task-lists" value={form.list} onChange={(e) => set({ list: e.target.value })} maxLength={40} />
          </label>
        </div>
        <datalist id="task-lists">{lists.map((l) => <option key={l} value={l} />)}</datalist>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={form.important} onChange={(e) => set({ important: e.target.checked })} /><Star size={14} className="text-amber-500" />Important</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={form.completed} onChange={(e) => set({ completed: e.target.checked })} />Done</label>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />}Save</button>
          <button type="button" onClick={onClose} className="rounded-card border border-surface-muted px-4 py-2 text-sm hover:bg-surface-muted">Cancel</button>
          <button type="button" onClick={onDelete} className="ml-auto flex items-center gap-2 rounded-card px-3 py-2 text-sm text-red-700 hover:bg-red-500/10 dark:text-red-400"><Trash2 size={15} />Delete</button>
        </div>
      </form>
    </div>
  );
}
