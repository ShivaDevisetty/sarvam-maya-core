"use client";

import { motion } from "framer-motion";
import { Activity, Flame, Heart, Sparkles } from "lucide-react";

interface ActivityRingsProps {
  movePct: number;      // 0 to 1+ (Move / Workouts)
  exercisePct: number;  // 0 to 1+ (Exercise / Active minutes)
  standPct: number;     // 0 to 1+ (Stand / Daily steps / Habit)
  moveLabel?: string;
  exerciseLabel?: string;
  standLabel?: string;
}

export function AppleActivityRings({
  movePct,
  exercisePct,
  standPct,
  moveLabel = "Workouts",
  exerciseLabel = "Exercise Min",
  standLabel = "Steps / Stand",
}: ActivityRingsProps) {
  // 3 Concentric Ring Radii
  const size = 180;
  const strokeWidth = 14;

  const r1 = 76; // Outer (Move)
  const r2 = 58; // Middle (Exercise)
  const r3 = 40; // Inner (Stand)

  const c1 = 2 * Math.PI * r1;
  const c2 = 2 * Math.PI * r2;
  const c3 = 2 * Math.PI * r3;

  const p1 = Math.min(1.5, Math.max(0, movePct));
  const p2 = Math.min(1.5, Math.max(0, exercisePct));
  const p3 = Math.min(1.5, Math.max(0, standPct));

  return (
    <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-8">
      {/* Concentric SVG Rings */}
      <div className="relative flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 transform drop-shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
        >
          <defs>
            {/* Move Gradient (Red / Coral) */}
            <linearGradient id="moveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FA114F" />
              <stop offset="100%" stopColor="#FF3366" />
            </linearGradient>

            {/* Exercise Gradient (Lime / Neon Green) */}
            <linearGradient id="exerciseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#92E32B" />
              <stop offset="100%" stopColor="#A1FF00" />
            </linearGradient>

            {/* Stand Gradient (Electric Cyan / Aqua) */}
            <linearGradient id="standGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00D2FF" />
              <stop offset="100%" stopColor="#0A84FF" />
            </linearGradient>
          </defs>

          {/* Background Tracks */}
          <circle cx={size / 2} cy={size / 2} r={r1} fill="none" stroke="#FA114F" strokeOpacity={0.18} strokeWidth={strokeWidth} />
          <circle cx={size / 2} cy={size / 2} r={r2} fill="none" stroke="#92E32B" strokeOpacity={0.18} strokeWidth={strokeWidth} />
          <circle cx={size / 2} cy={size / 2} r={r3} fill="none" stroke="#00D2FF" strokeOpacity={0.18} strokeWidth={strokeWidth} />

          {/* Animated Active Rings */}
          {/* Ring 1: Move */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r1}
            fill="none"
            stroke="url(#moveGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={c1}
            initial={{ strokeDashoffset: c1 }}
            animate={{ strokeDashoffset: c1 * (1 - p1) }}
            transition={{ duration: 1.2, ease: [0.22, 0.61, 0.36, 1] }}
          />

          {/* Ring 2: Exercise */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r2}
            fill="none"
            stroke="url(#exerciseGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={c2}
            initial={{ strokeDashoffset: c2 }}
            animate={{ strokeDashoffset: c2 * (1 - p2) }}
            transition={{ duration: 1.2, delay: 0.15, ease: [0.22, 0.61, 0.36, 1] }}
          />

          {/* Ring 3: Stand */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r3}
            fill="none"
            stroke="url(#standGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={c3}
            initial={{ strokeDashoffset: c3 }}
            animate={{ strokeDashoffset: c3 * (1 - p3) }}
            transition={{ duration: 1.2, delay: 0.3, ease: [0.22, 0.61, 0.36, 1] }}
          />
        </svg>

        {/* Center Activity Icon */}
        <div className="absolute flex flex-col items-center justify-center">
          <Activity size={18} className="text-[#FA114F]" />
        </div>
      </div>

      {/* Ring Legend & SF Pro Typography Breakdown */}
      <div className="flex flex-col gap-2.5 text-xs">
        {/* Move */}
        <div className="flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full bg-[#FA114F] shadow-[0_0_8px_#FA114F]" />
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-[#FA114F]">
              <span>MOVE</span>
              <span className="font-mono text-[11px] tabular-nums font-bold">
                {Math.round(p1 * 100)}%
              </span>
            </div>
            <span className="text-[11px] text-gray-500">{moveLabel}</span>
          </div>
        </div>

        {/* Exercise */}
        <div className="flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full bg-[#92E32B] shadow-[0_0_8px_#92E32B]" />
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-[#92E32B]">
              <span>EXERCISE</span>
              <span className="font-mono text-[11px] tabular-nums font-bold">
                {Math.round(p2 * 100)}%
              </span>
            </div>
            <span className="text-[11px] text-gray-500">{exerciseLabel}</span>
          </div>
        </div>

        {/* Stand / Steps */}
        <div className="flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full bg-[#00D2FF] shadow-[0_0_8px_#00D2FF]" />
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-[#00D2FF]">
              <span>STAND</span>
              <span className="font-mono text-[11px] tabular-nums font-bold">
                {Math.round(p3 * 100)}%
              </span>
            </div>
            <span className="text-[11px] text-gray-500">{standLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

