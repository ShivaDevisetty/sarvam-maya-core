"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAppActivity, type BuddyMood } from "./useAppActivity";

// A small character in the sidebar footer whose mood follows what the app is really doing (see useAppActivity).
// Plain SVG + Framer Motion, coloured from the sidebar palette. Decorative: pages keep their own save/error messages.
const MOUTH: Record<BuddyMood, string> = {
  idle: "M26 40 Q32 44 38 40",
  thinking: "M28 42 Q32 42 36 42",
  happy: "M23 38 Q32 49 41 38",
  worried: "M26 44 Q32 38 38 44",
  sleeping: "M29 42 Q32 44 35 42",
};
const TITLE: Record<BuddyMood, string> = {
  idle: "All quiet",
  thinking: "Working on it…",
  happy: "Saved!",
  worried: "Something went wrong",
  sleeping: "Resting. Move or click to wake me",
};

export function Buddy({ size = 36 }: { size?: number }) {
  const mood = useAppActivity();
  const still = useReducedMotion();
  const [blink, setBlink] = useState(false);

  // Blink every few seconds while awake.
  useEffect(() => {
    if (mood === "sleeping" || still) return;
    let timer = 0;
    const loop = () => { timer = window.setTimeout(() => { setBlink(true); window.setTimeout(() => setBlink(false), 130); loop(); }, 2600 + Math.random() * 3200); };
    loop();
    return () => window.clearTimeout(timer);
  }, [mood, still]);

  const body = still ? {} : {
    idle: { y: [0, -1.2, 0], transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const } },
    thinking: { rotate: [-4, 4, -4], transition: { duration: 1.4, repeat: Infinity, ease: "easeInOut" as const } },
    happy: { y: [0, -9, 0, -5, 0], transition: { duration: 0.9, ease: "easeOut" as const } },
    worried: { x: [0, -3, 3, -2, 2, 0], transition: { duration: 0.5 } },
    sleeping: { scale: [1, 1.03, 1], transition: { duration: 4, repeat: Infinity, ease: "easeInOut" as const } },
  }[mood];
  const eyeScaleY = mood === "sleeping" || blink ? 0.12 : mood === "happy" ? 0.55 : 1;
  const look = !still && mood === "thinking" ? { x: [-2, 2, 2, -2], y: [-1, -1, 0, 0], transition: { duration: 2.4, repeat: Infinity } } : { x: 0, y: 0 };

  return (
    <span title={TITLE[mood]} aria-hidden="true" data-mood={mood} className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size} className="overflow-visible">
        <motion.g style={{ originX: "32px", originY: "56px" }} animate={body} initial={false}>
          {/* antenna */}
          <motion.path d="M32 12 Q30 6 34 3" fill="none" stroke="var(--sb-active-bg)" strokeWidth={2.5} strokeLinecap="round"
            animate={still ? {} : { rotate: mood === "happy" ? [0, 18, -12, 0] : [0, 6, 0] }} style={{ originX: "32px", originY: "12px" }}
            transition={{ duration: mood === "happy" ? 0.7 : 2.6, repeat: mood === "happy" ? 0 : Infinity }} />
          <circle cx="34" cy="3" r="2.6" fill="var(--accent-2)" />
          {/* body */}
          <rect x="10" y="12" width="44" height="42" rx="20" fill="var(--sb-active-bg)" />
          <ellipse cx="32" cy="50" rx="14" ry="3" fill="var(--sb-active-text)" opacity="0.08" />
          {/* cheeks */}
          <circle cx="19" cy="38" r="3.4" fill="var(--accent-2)" opacity={mood === "worried" ? 0.15 : 0.45} />
          <circle cx="45" cy="38" r="3.4" fill="var(--accent-2)" opacity={mood === "worried" ? 0.15 : 0.45} />
          {/* eyes */}
          <motion.g animate={look}>
            {[24, 40].map((cx) => (
              <motion.ellipse key={cx} cx={cx} cy="30" rx="3.6" ry="4.2" fill="var(--sb-active-text)" style={{ originX: `${cx}px`, originY: "30px" }}
                animate={{ scaleY: eyeScaleY }} transition={{ duration: 0.12 }} />
            ))}
          </motion.g>
          {/* worried brows */}
          {mood === "worried" && <path d="M19 22 L27 24 M45 22 L37 24" stroke="var(--sb-active-text)" strokeWidth={2.2} strokeLinecap="round" />}
          <motion.path d={MOUTH[mood]} animate={{ d: MOUTH[mood] }} fill="none" stroke="var(--sb-active-text)" strokeWidth={2.6} strokeLinecap="round" transition={{ duration: 0.25 }} />
        </motion.g>
      </svg>

      <AnimatePresence>
        {mood === "thinking" && (
          <motion.span key="dots" initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute -right-2 -top-2 flex gap-0.5 rounded-full bg-sb-active px-1 py-0.5">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="h-1 w-1 rounded-full bg-sb-active-fg" animate={still ? {} : { opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
            ))}
          </motion.span>
        )}
        {mood === "worried" && (
          <motion.span key="drop" initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 3 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
            className="absolute right-0 top-1 h-2 w-1.5 rounded-b-full rounded-t-[40%] bg-[#7cc8f5]" />
        )}
        {mood === "happy" && (
          <motion.span key="spark" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 0], scale: [0.4, 1.1, 0.8] }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}
            className="absolute -right-1.5 -top-1.5 text-[11px] leading-none text-sb">✦</motion.span>
        )}
        {mood === "sleeping" && (
          <motion.span key="z" className="absolute -right-2 -top-3 text-[10px] font-bold leading-none text-sb-muted"
            animate={still ? { opacity: 1 } : { opacity: [0, 1, 0], y: [2, -6] }} transition={{ duration: 2.4, repeat: Infinity }}>z z</motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
