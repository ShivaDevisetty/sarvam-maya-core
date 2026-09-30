"use client";

import { useEffect, useState, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { 
  Check, 
  Clock3, 
  Plus, 
  Trash2, 
  AlertCircle, 
  Flame, 
  Calendar, 
  CheckCircle2, 
  Filter
} from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { IconChip } from "@/components/ui/IconChip";

type Deadline = { 
  id: string; 
  title: string; 
  dueDate: string; 
  category: string | null; 
  notes: string | null; 
  completed: boolean 
};

type UrgencyStatus = { 
  label: string; 
  code: string; 
  badgeClass: string; 
  borderClass: string;
  isOverdue: boolean;
  isToday: boolean;
};

export default function DeadlinesPage() {
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "urgent" | "completed">("all");

  async function loadDeadlines() { 
    setLoading(true); 
    const response = await fetch("/api/deadlines"); 
    if (response.ok) setDeadlines(await response.json()); 
    setLoading(false); 
  }
  
  useEffect(() => { 
    loadDeadlines(); 
  }, []);

  async function addDeadline(formData: FormData) {
    const response = await fetch("/api/deadlines", { 
      method: "POST", 
      headers: { "Content-Type": "application/json" }, 
      body: JSON.stringify({ 
        title: formData.get("title"), 
        dueDate: formData.get("dueDate"), 
        category: formData.get("category"), 
        notes: formData.get("notes") 
      }) 
    });
    if (response.ok) { 
      setShowForm(false); 
      loadDeadlines(); 
    }
  }

  async function toggleDeadline(deadline: Deadline) {
    const response = await fetch(`/api/deadlines/${deadline.id}`, { 
      method: "PATCH", 
      headers: { "Content-Type": "application/json" }, 
      body: JSON.stringify({ completed: !deadline.completed }) 
    });
    if (response.ok) {
      setDeadlines((current) => 
        current.map((item) => item.id === deadline.id ? { ...item, completed: !item.completed } : item)
      );
    }
  }

  async function deleteDeadline(id: string) { 
    const response = await fetch(`/api/deadlines/${id}`, { method: "DELETE" }); 
    if (response.ok) {
      setDeadlines((current) => current.filter((item) => item.id !== id)); 
    }
  }

  const stats = useMemo(() => {
    let overdueCount = 0;
    let urgentCount = 0;
    let activeCount = 0;
    let completedCount = 0;

    deadlines.forEach((d) => {
      if (d.completed) {
        completedCount++;
      } else {
        activeCount++;
        const days = daysUntil(d.dueDate);
        if (days < 0) overdueCount++;
        else if (days <= 3) urgentCount++;
      }
    });

    return { total: deadlines.length, active: activeCount, overdue: overdueCount, urgent: urgentCount, completed: completedCount };
  }, [deadlines]);

  const filteredDeadlines = useMemo(() => {
    return deadlines.filter((d) => {
      if (filter === "completed") return d.completed;
      if (filter === "active") return !d.completed;
      if (filter === "urgent") {
        if (d.completed) return false;
        const days = daysUntil(d.dueDate);
        return days <= 3;
      }
      return true;
    });
  }, [deadlines, filter]);

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconChip icon="clock" tint="peach" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Deadlines</h1>
              <span className="rounded-full border border-purple-500/20 bg-purple-500/10 px-2.5 py-0.5 text-xs font-mono font-medium text-purple-600 dark:text-purple-400">
                Linear Triage
              </span>
            </div>
            <p className="text-sm text-gray-500">
              High-precision urgency countdowns and milestone timelines.
            </p>
          </div>
        </div>

        <button 
          onClick={() => setShowForm((current) => !current)} 
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5e6ad2] hover:bg-[#4b55be] px-4 py-2 text-sm font-medium text-white shadow-sm transition-all active:scale-95"
        >
          <Plus size={16} /> 
          Add deadline
        </button>
      </div>

      {/* Linear Triage Metric Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          onClick={() => setFilter(filter === "all" ? "all" : "all")}
          className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
            filter === "all"
              ? "border-[#5e6ad2]/50 bg-surface shadow-sm"
              : "border-border/60 bg-surface/60 hover:bg-surface"
          }`}
        >
          <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400">Total Tracked</span>
          <span className="mt-1 font-mono text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</span>
        </button>

        <button
          onClick={() => setFilter(filter === "urgent" ? "all" : "urgent")}
          className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
            filter === "urgent"
              ? "border-amber-500/50 bg-amber-50/20 dark:bg-amber-950/20 shadow-sm"
              : "border-border/60 bg-surface/60 hover:bg-surface"
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <Flame size={12} /> Urgent (&le; 3d)
          </span>
          <span className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.urgent}</span>
        </button>

        <button
          onClick={() => setFilter(filter === "active" ? "all" : "active")}
          className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
            filter === "active"
              ? "border-rose-500/50 bg-rose-50/20 dark:bg-rose-950/20 shadow-sm"
              : "border-border/60 bg-surface/60 hover:bg-surface"
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <AlertCircle size={12} /> Overdue
          </span>
          <span className="mt-1 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">{stats.overdue}</span>
        </button>

        <button
          onClick={() => setFilter(filter === "completed" ? "all" : "completed")}
          className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
            filter === "completed"
              ? "border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-sm"
              : "border-border/60 bg-surface/60 hover:bg-surface"
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={12} /> Completed
          </span>
          <span className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.completed}</span>
        </button>
      </div>

      {/* Add Form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form 
            {...formSlide} 
            action={addDeadline} 
            className="overflow-hidden rounded-xl border border-[#5e6ad2]/30 bg-surface p-6 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">New Milestone Deadline</h3>
              <span className="text-[11px] font-mono text-gray-400">ISO 8601 UTC</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title" name="title" required placeholder="Renew passport, Tax filing..." />
              <Field label="Due date" name="dueDate" type="date" required />
              <Field label="Category" name="category" placeholder="Document, Financial, Project..." />
              <label className="flex flex-col gap-1 text-xs md:col-span-2">
                <span className="font-medium text-gray-500 dark:text-gray-400">Context Notes</span>
                <textarea 
                  name="notes" 
                  rows={2} 
                  placeholder="Additional context or checklist items..."
                  className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-[#5e6ad2] transition-colors" 
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button 
                type="button" 
                onClick={() => setShowForm(false)} 
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-gray-500 hover:bg-surface-muted transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="rounded-lg bg-[#5e6ad2] px-4 py-2 text-xs font-medium text-white hover:bg-[#4b55be] transition-colors"
              >
                Create Deadline
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Deadlines List */}
      {loading ? (
        <Card tint="peach">
          <div className="py-8 text-center font-mono text-xs text-gray-400">Loading countdown engine...</div>
        </Card>
      ) : filteredDeadlines.length === 0 ? (
        <Card tint="peach">
          <div className="p-8 text-center">
            <Clock3 className="mx-auto mb-3 text-orange-600 dark:text-orange-400 opacity-60" size={32} />
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200">No deadlines in this filter</p>
            <p className="mt-1 text-xs text-gray-400">Switch filter view or create a new deadline milestone.</p>
          </div>
        </Card>
      ) : (
        <motion.div variants={listContainer} initial="initial" animate="animate" className="space-y-2.5">
          {filteredDeadlines.map((deadline) => (
            <DeadlineRow 
              key={deadline.id} 
              deadline={deadline} 
              onToggle={toggleDeadline} 
              onDelete={deleteDeadline} 
            />
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

function DeadlineRow({ 
  deadline, 
  onToggle, 
  onDelete 
}: { 
  deadline: Deadline; 
  onToggle: (deadline: Deadline) => void; 
  onDelete: (id: string) => void 
}) { 
  const urgency = getUrgency(deadline.dueDate, deadline.completed); 
  const formattedDate = new Date(deadline.dueDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  return (
    <motion.article 
      variants={listItem} 
      {...cardHover} 
      className={`group flex items-center justify-between gap-3 rounded-xl border bg-surface p-3.5 transition-all ${urgency.borderClass}`}
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        {/* Checkbox */}
        <button 
          aria-label={deadline.completed ? "Reopen deadline" : "Complete deadline"} 
          onClick={() => onToggle(deadline)} 
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
            deadline.completed 
              ? "border-[#5e6ad2] bg-[#5e6ad2] text-white" 
              : "border-border hover:border-[#5e6ad2]"
          }`}
        >
          {deadline.completed && <Check size={12} strokeWidth={3} />}
        </button>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`text-sm font-medium tracking-tight ${
              deadline.completed ? "text-gray-400 line-through dark:text-gray-500" : "text-gray-900 dark:text-gray-100"
            }`}>
              {deadline.title}
            </h2>

            {deadline.category && (
              <span className="rounded border border-border/60 bg-surface-muted/60 px-1.5 py-0.5 text-[10px] font-mono text-gray-500">
                {deadline.category}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-gray-400">
            <span className="flex items-center gap-1 font-mono">
              <Calendar size={11} className="text-gray-400" />
              {formattedDate}
            </span>
            {deadline.notes && (
              <span className="truncate max-w-[280px] text-gray-500 dark:text-gray-400">
                {deadline.notes}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right urgency pill + delete action */}
      <div className="flex items-center gap-3 shrink-0">
        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono font-medium ${urgency.badgeClass}`}>
          {urgency.isOverdue && <AlertCircle size={11} />}
          {urgency.isToday && <Flame size={11} />}
          {urgency.label}
        </span>

        <button 
          aria-label={`Delete ${deadline.title}`} 
          onClick={() => onDelete(deadline.id)} 
          className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all rounded"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </motion.article>
  ); 
}

function getUrgency(value: string, completed: boolean): UrgencyStatus { 
  if (completed) {
    return { 
      label: "Resolved", 
      code: "DONE", 
      badgeClass: "bg-surface-muted text-gray-400 border border-border/40", 
      borderClass: "border-border/40 opacity-60",
      isOverdue: false,
      isToday: false
    }; 
  }

  const days = daysUntil(value); 
  if (days < 0) {
    return { 
      label: `+${Math.abs(days)}d OVERDUE`, 
      code: "OVERDUE", 
      badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20", 
      borderClass: "border-rose-500/30 bg-rose-500/[0.02]",
      isOverdue: true,
      isToday: false
    }; 
  }
  if (days === 0) {
    return { 
      label: "DUE TODAY", 
      code: "TODAY", 
      badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold", 
      borderClass: "border-amber-500/40 bg-amber-500/[0.02]",
      isOverdue: false,
      isToday: true
    }; 
  }
  if (days <= 3) {
    return { 
      label: `T-${days}d`, 
      code: "URGENT", 
      badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20", 
      borderClass: "border-amber-500/20",
      isOverdue: false,
      isToday: false
    }; 
  }
  return { 
    label: `T-${days}d`, 
    code: "NORMAL", 
    badgeClass: "bg-surface-muted text-gray-500 border border-border/40", 
    borderClass: "border-border/60",
    isOverdue: false,
    isToday: false
  }; 
}

function daysUntil(value: string) { 
  const today = new Date(); 
  const due = new Date(value); 
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(); 
  const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime(); 
  return Math.round((startDue - startToday) / 86400000); 
}

function Field({ 
  label, 
  name, 
  type = "text", 
  required, 
  placeholder 
}: { 
  label: string; 
  name: string; 
  type?: string; 
  required?: boolean; 
  placeholder?: string 
}) { 
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <input 
        name={name} 
        type={type} 
        required={required} 
        placeholder={placeholder} 
        className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-[#5e6ad2] transition-colors" 
      />
    </label>
  ); 
}
