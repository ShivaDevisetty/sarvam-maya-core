"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Activity, DollarSign, Plus, Search } from "lucide-react";
import { TelemetryHud } from "./TelemetryHud";

export function HudWidgets({ visible }: { visible: boolean }) {
  if (!visible) return null;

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
        className="flex items-center gap-2.5 liquid-glass rounded-full px-3.5 py-1.5 text-xs transition hover:border-accent/60 hover:bg-surface/95"
      >
        <Search size={13} className="text-accent" />
        <span className="font-medium">Quick Command</span>
        <kbd className="rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[9px] font-mono text-muted">⌘K</kbd>
      </button>

      {/* 2. Quick Action Floating Pill (Linear style shortcuts) */}
      <div className="flex items-center gap-1.5 liquid-glass rounded-full p-1 text-xs">
        <Link
          href="/tasks"
          title="Add or view tasks (Shortcut: T)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-fg transition hover:bg-accent-soft"
        >
          <Plus size={12} className="text-accent" />
          <span>Task</span>
          <kbd className="rounded bg-surface-muted px-1 py-0.5 text-[10px] font-mono text-muted">T</kbd>
        </Link>
        <span className="h-3 w-px bg-line" />
        <Link
          href="/fitness"
          title="Log workout or weight (Shortcut: F)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-fg transition hover:bg-accent-soft"
        >
          <Activity size={12} className="text-emerald-400" />
          <span>Fitness</span>
          <kbd className="rounded bg-surface-muted px-1 py-0.5 text-[10px] font-mono text-muted">F</kbd>
        </Link>
        <span className="h-3 w-px bg-line" />
        <Link
          href="/expenses"
          title="Log spending or check budgets (Shortcut: E)"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-fg transition hover:bg-accent-soft"
        >
          <DollarSign size={12} className="text-amber-400" />
          <span>Expense</span>
          <kbd className="rounded bg-surface-muted px-1 py-0.5 text-[10px] font-mono text-muted">E</kbd>
        </Link>
      </div>
    </motion.aside>
  );
}
