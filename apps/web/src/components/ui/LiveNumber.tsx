"use client";

import { useSyncExternalStore } from "react";
import { CountUp } from "@/components/ui/CountUp";
import { DEMO_LIVE, DEMO_TICK_MS, demoFactor } from "@/lib/demoLive";

// Demo mode's one shared clock (lib/demoLive.ts): a single interval for the whole page, started by the first value
// that listens and stopped when the last one goes; it skips ticks while the tab is hidden. Tick 0 on the server and
// before mount, so the first paint is the real value.
let tick = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (DEMO_LIVE && timer === undefined) {
    timer = window.setInterval(() => {
      if (document.hidden) return;
      tick += 1;
      listeners.forEach((l) => l());
    }, DEMO_TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer !== undefined) { window.clearInterval(timer); timer = undefined; }
  };
}
export function useDemoTick() {
  return useSyncExternalStore(subscribe, () => tick, () => 0);
}

// `value`, drifted by demo mode (`spread` is how far it may wander, 0.03 = ±3%); the real value when demo mode is off.
export function useDemoValue(id: string, value: number, spread = 0.03) {
  const t = useDemoTick();
  return DEMO_LIVE ? value * demoFactor(id, t, spread) : value;
}

// A KPI number: counts up from 0 on first view, then glides to each new value (CountUp, which follows Settings ›
// Animations and Count up numbers), with demo mode's drift on top.
export function LiveNumber({ id, value, format, spread = 0.03 }: { id: string; value: number; format: (v: number) => string; spread?: number }) {
  return <CountUp value={useDemoValue(id, value, spread)} format={format} duration={0.8} />;
}

// The label that says the numbers are moving on their own. `short` says just "Demo" below xl, where the top bar is tight.
export function DemoBadge({ className = "", short = false }: { className?: string; short?: boolean }) {
  if (!DEMO_LIVE) return null;
  return (
    <span className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-full bg-container px-3 text-xs font-semibold text-on-container ${className}`} title="Numbers and charts move on their own in demo mode; nothing is saved">
      <span aria-hidden="true" className="demo-dot h-2 w-2 rounded-full bg-accent" />
      {short ? <><span className="xl:hidden">Demo</span><span className="hidden xl:inline">Demo data · live</span></> : "Demo data · live"}
    </span>
  );
}
