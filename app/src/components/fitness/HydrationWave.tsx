"use client";

import { motion } from "framer-motion";
import { Droplet, Plus } from "lucide-react";
import { useState } from "react";

interface HydrationWaveProps {
  currentLiters: number;
  targetLiters?: number;
  onAddWater?: (liters: number) => void;
}

export function HydrationWave({
  currentLiters: initialLiters = 1.8,
  targetLiters = 3.0,
  onAddWater,
}: HydrationWaveProps) {
  const [liters, setLiters] = useState(initialLiters);
  const [addedAnim, setAddedAnim] = useState(false);

  const pct = Math.min(100, Math.round((liters / targetLiters) * 100));

  function addWater(amount: number) {
    const next = Math.round((liters + amount) * 10) / 10;
    setLiters(next);
    setAddedAnim(true);
    setTimeout(() => setAddedAnim(false), 800);
    onAddWater?.(amount);
  }

  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-500">
            <Droplet size={15} fill="currentColor" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Hydration Tracker
          </span>
        </div>
        <span className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
          {pct}% Target
        </span>
      </div>

      {/* Main Fluid Glass Display */}
      <div className="my-4 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-extrabold tracking-tight tabular-nums text-cyan-600 dark:text-cyan-400">
              {liters}
            </span>
            <span className="text-sm font-semibold text-gray-400">/ {targetLiters} L</span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {liters >= targetLiters ? "Daily goal achieved!" : `${Math.round((targetLiters - liters) * 10) / 10}L remaining today`}
          </p>
        </div>

        {/* Animated Water Reservoir Gauge */}
        <div className="relative h-20 w-16 overflow-hidden rounded-2xl border-2 border-cyan-500/30 bg-cyan-500/5 shadow-inner">
          {/* Water Fill Level */}
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: `${pct}%` }}
            transition={{ type: "spring", damping: 20, stiffness: 200 }}
            className="absolute bottom-0 w-full bg-gradient-to-t from-cyan-600 via-cyan-500 to-sky-400"
          >
            {/* Animated Surface Ripple */}
            <div className="absolute -top-1 left-0 h-2 w-full animate-pulse bg-white/40 blur-[1px]" />
          </motion.div>

          {/* Droplet overlay icon */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Droplet size={18} className="text-cyan-600/40 dark:text-white/30" />
          </div>
        </div>
      </div>

      {/* Quick Add Buttons */}
      <div className="flex items-center gap-2 pt-2 border-t border-surface-muted">
        <button
          type="button"
          onClick={() => addWater(0.25)}
          className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-cyan-500/20 bg-cyan-500/5 py-1.5 text-xs font-semibold text-cyan-600 transition hover:bg-cyan-500/15 dark:text-cyan-400"
        >
          <Plus size={12} />
          <span>+250 ml</span>
        </button>

        <button
          type="button"
          onClick={() => addWater(0.5)}
          className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-cyan-500 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600"
        >
          <Plus size={12} />
          <span>+500 ml</span>
        </button>
      </div>
    </div>
  );
}

