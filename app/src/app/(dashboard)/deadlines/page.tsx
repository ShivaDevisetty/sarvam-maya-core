"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock3, Plus, Trash2 } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { IconChip } from "@/components/ui/IconChip";

type Deadline = { id: string; title: string; dueDate: string; category: string | null; notes: string | null; completed: boolean };

type Urgency = { label: string; className: string };

export default function DeadlinesPage() {
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function loadDeadlines() { setLoading(true); const response = await fetch("/api/deadlines"); if (response.ok) setDeadlines(await response.json()); setLoading(false); }
  useEffect(() => { loadDeadlines(); }, []);

  async function addDeadline(formData: FormData) {
    const response = await fetch("/api/deadlines", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: formData.get("title"), dueDate: formData.get("dueDate"), category: formData.get("category"), notes: formData.get("notes") }) });
    if (response.ok) { setShowForm(false); loadDeadlines(); }
  }

  async function toggleDeadline(deadline: Deadline) {
    const response = await fetch(`/api/deadlines/${deadline.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed: !deadline.completed }) });
    if (response.ok) setDeadlines((current) => current.map((item) => item.id === deadline.id ? { ...item, completed: !item.completed } : item));
  }

  async function deleteDeadline(id: string) { const response = await fetch(`/api/deadlines/${id}`, { method: "DELETE" }); if (response.ok) setDeadlines((current) => current.filter((item) => item.id !== id)); }

  return <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8"><div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><IconChip icon={Clock3} tint="peach" /><div><h1 className="text-3xl font-bold">Deadlines</h1><p className="text-sm text-gray-500">Keep important dates visible before they become urgent.</p></div></div><button onClick={() => setShowForm((current) => !current)} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"><Plus size={16} /> Add deadline</button></div>
    <AnimatePresence initial={false}>{showForm && <motion.form {...formSlide} action={addDeadline} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6"><div className="grid gap-4 md:grid-cols-2"><Field label="Title" name="title" required placeholder="Renew passport" /><Field label="Due date" name="dueDate" type="date" required /><Field label="Category" name="category" placeholder="Document, bill, personal" /><label className="flex flex-col gap-1 text-sm md:col-span-2"><span className="text-gray-500">Notes</span><textarea name="notes" rows={3} className="resize-none rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label></div><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted">Cancel</button><button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white">Save deadline</button></div></motion.form>}</AnimatePresence>
    {loading ? <Card tint="peach"><div className="text-center text-sm text-gray-500">Loading deadlines...</div></Card> : deadlines.length === 0 ? <Card tint="peach"><div className="p-6 text-center"><Clock3 className="mx-auto mb-3 text-orange-600" size={28} /><p className="text-sm font-medium">No deadlines yet</p></div></Card> : <motion.div variants={listContainer} initial="initial" animate="animate" className="space-y-3">{deadlines.map((deadline) => <DeadlineRow key={deadline.id} deadline={deadline} onToggle={toggleDeadline} onDelete={deleteDeadline} />)}</motion.div>}
  </motion.div>;
}

function DeadlineRow({ deadline, onToggle, onDelete }: { deadline: Deadline; onToggle: (deadline: Deadline) => void; onDelete: (id: string) => void }) { const urgency = getUrgency(deadline.dueDate, deadline.completed); return <motion.article variants={listItem} {...cardHover} className={`flex items-start gap-3 rounded-card border bg-surface p-4 ${urgency.className}`}><button aria-label={deadline.completed ? "Reopen deadline" : "Complete deadline"} onClick={() => onToggle(deadline)} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${deadline.completed ? "border-accent bg-accent text-white" : "border-gray-300 hover:border-accent"}`}>{deadline.completed && <Check size={13} />}</button><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className={`text-sm font-medium ${deadline.completed ? "text-gray-400 line-through" : ""}`}>{deadline.title}</h2>{deadline.category && <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] text-gray-500">{deadline.category}</span>}</div><p className="mt-1 text-xs font-medium">{urgency.label}</p>{deadline.notes && <p className="mt-2 text-xs text-gray-500">{deadline.notes}</p>}</div><button aria-label={`Delete ${deadline.title}`} onClick={() => onDelete(deadline.id)} className="text-gray-300 hover:text-red-700"><Trash2 size={16} /></button></motion.article>; }

function getUrgency(value: string, completed: boolean): Urgency { if (completed) return { label: "Completed", className: "border-surface-muted" }; const days = daysUntil(value); if (days < 0) return { label: `Overdue by ${Math.abs(days)} days`, className: "border-red-200 bg-red-50/40 text-red-700" }; if (days <= 3) return { label: days === 0 ? "Due today" : `Due in ${days} days`, className: "border-orange-200 bg-orange-50/40 text-orange-700" }; return { label: `Due in ${days} days`, className: "border-surface-muted" }; }
function daysUntil(value: string) { const today = new Date(); const due = new Date(value); const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(); const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime(); return Math.round((startDue - startToday) / 86400000); }
function Field({ label, name, type = "text", required, placeholder }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string }) { return <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">{label}</span><input name={name} type={type} required={required} placeholder={placeholder} className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent" /></label>; }
