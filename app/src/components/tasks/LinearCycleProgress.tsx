"use client";

import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, Flame, Sparkles } from "lucide-react";

interface CycleProps {
  total: number;
  completed: number;
  activeCycleName?: string;
}

export function LinearCycleProgress({ total, completed, activeCycleName = "Sprint Cycle" }: CycleProps) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const inProgress = Math.max(0, total - completed);

  return (
    <div className="mb-6 rounded-2xl border border-white/10 bg-[#0F1011]/80 p-4 shadow-[0_4px_24px_rgba(0,0,0,0.3)] backdrop-blur-xl transition hover:border-[#5E6AD2]/50">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#5E6AD2]/20 text-[#828FFF]">
            <Flame size={12} />
          </span>
          <span className="font-semibold text-white">{activeCycleName}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#8A8F98]">
            Linear Flow
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <CheckCircle2 size={12} />
            <b>{completed}</b> done
          </span>
          <span className="flex items-center gap-1.5 text-[#8A8F98]">
            <CircleDashed size={12} className="text-[#828FFF]" />
            <b>{inProgress}</b> remaining
          </span>
          <span className="rounded bg-[#5E6AD2]/20 px-2 py-0.5 font-bold text-[#828FFF]">
            {percent}%
          </span>
        </div>
      </div>

      {/* Progress track */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }}
          className="h-full bg-gradient-to-r from-[#5E6AD2] via-[#828FFF] to-emerald-400"
        />
      </div>
    </div>
  );
}

