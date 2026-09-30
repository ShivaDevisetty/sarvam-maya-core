"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, ChevronRight, DollarSign, Plus, Search, Sparkles } from "lucide-react";
import { TelemetryHud } from "./TelemetryHud";

interface HabitSummary {
  total: number;
  completed: number;
}

export function HudWidgets({ visible }: { visible: boolean }) {
  const [habits, setHabits] = useState<HabitSummary | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    fetch("/api/habits")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : [];
        const completed = list.filter((h: any) => h.completedToday).length;
        setHabits({ total: list.length, completed });
      })
      .catch(() => setHabits(null));
    return () => {
      cancelled = true;
    };
  }, [visible]);

  if (!visible) return null;

  const pct = habits && habits.total > 0 ? Math.round((habits.completed / habits.total) * 100) : 0;
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <motion.aside
      initial={{ opacity: 0, y: -12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.95 }}
      transition={{ type: "spring", damping: 25, stiffness: 300 }}
      aria-label="Dashboard widgets"
      className="pointer-events-auto absolute right-[clamp(16px,3vw,36px)] top-5 z-20 flex flex-col items-end gap-3 max-sm:right-3 max-sm:top-3"
    >
      {/* 0. Hardware Telemetry HUD (Raycast & Linear style) */}
      <TelemetryHud />

      {/* 1. Quick Search Capsule */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("palette:open"))}
        className="flex items-center gap-2.5 rounded-full border border-white/10 bg-[#0F1011]/80 px-3.5 py-1.5 text-xs text-[#F7F8F8] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:border-[#5E6AD2]/60 hover:bg-[#141516]/95"
      >
        <Search size={13} className="text-[#5E6AD2]" />
        <span className="font-medium">Quick Command</span>
        <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-[9px] font-mono text-[#8A8F98]">⌘K</kbd>
      </button>

      {/* 2. Today's Habits Progress Pill */}
      {habits && habits.total > 0 && (
        <Link
          href="/habits"
          className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0F1011]/80 p-2 pr-3.5 text-xs text-[#F7F8F8] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:border-[#5E6AD2]/60 hover:bg-[#141516]/95"
        >
          <div className="relative grid h-10 w-10 place-items-center">
            <svg width={40} height={40} className="-rotate-90">
              <circle
                cx={20}
                cy={20}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={3.5}
              />
              <circle
                cx={20}
                cy={20}
                r={radius}
                fill="none"
                stroke="#10b981"
                strokeWidth={3.5}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <span className="absolute text-[10px] font-bold tabular-nums text-emerald-400">
              {pct}%
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-[#8A8F98]">Habits Today</span>
            <span className="font-semibold text-white">
              {habits.completed} of {habits.total} complete
            </span>
          </div>
          <ChevronRight size={14} className="text-[#8A8F98] opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
        </Link>
      )}

      {/* 3. Quick Action Floating Pill (Linear style shortcuts) */}
      <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0F1011]/80 p-1 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <Link
          href="/tasks"
          title="Add or view tasks (Shortcut: T)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#F7F8F8] transition hover:bg-white/15"
        >
          <Plus size={12} className="text-[#5E6AD2]" />
          <span>Task</span>
          <kbd className="rounded bg-white/10 px-1 py-0.2 text-[8px] font-mono text-[#8A8F98]">T</kbd>
        </Link>
        <span className="h-3 w-px bg-white/15" />
        <Link
          href="/fitness"
          title="Log workout or weight (Shortcut: F)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#F7F8F8] transition hover:bg-white/15"
        >
          <Activity size={12} className="text-emerald-400" />
          <span>Fitness</span>
          <kbd className="rounded bg-white/10 px-1 py-0.2 text-[8px] font-mono text-[#8A8F98]">F</kbd>
        </Link>
        <span className="h-3 w-px bg-white/15" />
        <Link
          href="/expenses"
          title="Log spending or check budgets (Shortcut: E)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#F7F8F8] transition hover:bg-white/15"
        >
          <DollarSign size={12} className="text-amber-400" />
          <span>Expense</span>
          <kbd className="rounded bg-white/10 px-1 py-0.2 text-[8px] font-mono text-[#8A8F98]">E</kbd>
        </Link>
      </div>
    </motion.aside>
  );
}
