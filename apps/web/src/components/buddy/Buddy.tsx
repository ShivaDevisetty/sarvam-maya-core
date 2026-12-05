"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { Check, Shuffle } from "@/components/icons/lucide";
import { useAppActivity, type BuddyMood } from "./useAppActivity";
import { OUTFITS, useOutfit, type Outfit } from "./outfits";

const GROUPS = ["Everyday", "Festivals", "Achievements"] as const;

// A small character in the sidebar footer whose mood follows what the app is really doing (see useAppActivity),
// wearing an outfit that changes every 5 minutes (outfits.tsx). Click it to pick an outfit, or go back to automatic.
// Plain SVG + Framer Motion, coloured from the sidebar palette. Pages keep their own save/error messages.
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

// The drawing only: used live in the sidebar and as still previews in the outfit menu.
export function BuddyArt({ mood, outfit, still, blink = false, size }: { mood: BuddyMood; outfit: Outfit; still: boolean; blink?: boolean; size: number }) {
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
    <svg viewBox="0 0 64 64" width={size} height={size} className="overflow-visible" aria-hidden="true">
      <motion.g style={{ originX: "32px", originY: "56px" }} animate={body} initial={false}>
        {/* antenna (hats replace it) */}
        {!outfit.hidesAntenna && (<>
          <motion.path d="M32 12 Q30 6 34 3" fill="none" stroke="var(--sb-active-bg)" strokeWidth={2.5} strokeLinecap="round"
            animate={still ? {} : { rotate: mood === "happy" ? [0, 18, -12, 0] : [0, 6, 0] }} style={{ originX: "32px", originY: "12px" }}
            transition={{ duration: mood === "happy" ? 0.7 : 2.6, repeat: mood === "happy" ? 0 : Infinity }} />
          <circle cx="34" cy="3" r="2.6" fill="var(--accent-2)" />
        </>)}
        {/* body */}
        <rect x="10" y="12" width="44" height="42" rx="20" fill="var(--sb-active-bg)" />
        <ellipse cx="32" cy="50" rx="14" ry="3" fill="var(--sb-active-text)" opacity="0.08" />
        {/* cheeks */}
        <circle cx="19" cy="38" r="3.4" fill="var(--accent-2)" opacity={mood === "worried" ? 0.15 : 0.45} />
        <circle cx="45" cy="38" r="3.4" fill="var(--accent-2)" opacity={mood === "worried" ? 0.15 : 0.45} />
        {/* eyes (sunglasses cover them) */}
        {!outfit.hidesEyes && <motion.g animate={look}>
          {[24, 40].map((cx) => (
            <motion.ellipse key={cx} cx={cx} cy="30" rx="3.6" ry="4.2" fill="var(--sb-active-text)" style={{ originX: `${cx}px`, originY: "30px" }}
              animate={{ scaleY: eyeScaleY }} transition={{ duration: 0.12 }} />
          ))}
        </motion.g>}
        {/* worried brows */}
        {mood === "worried" && <path d="M19 22 L27 24 M45 22 L37 24" stroke="var(--sb-active-text)" strokeWidth={2.2} strokeLinecap="round" />}
        <motion.path d={MOUTH[mood]} animate={{ d: MOUTH[mood] }} fill="none" stroke="var(--sb-active-text)" strokeWidth={2.6} strokeLinecap="round" transition={{ duration: 0.25 }} />
        {/* the outfit pops in when it changes */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.g key={outfit.id} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}
            style={{ originX: "32px", originY: "24px" }} transition={{ duration: still ? 0 : 0.35 }}>{outfit.front}</motion.g>
        </AnimatePresence>
      </motion.g>
    </svg>
  );
}

export function Buddy({ size = 46, initial = null }: { size?: number; initial?: string | null }) {
  const mood = useAppActivity();
  const { outfit, pinned, choose } = useOutfit(initial);
  const still = !!useReducedMotion();
  const [blink, setBlink] = useState(false);
  const [menu, setMenu] = useState<{ left: number; bottom: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Blink every few seconds while awake.
  useEffect(() => {
    if (mood === "sleeping" || still) return;
    let timer = 0;
    const loop = () => { timer = window.setTimeout(() => { setBlink(true); window.setTimeout(() => setBlink(false), 130); loop(); }, 2600 + Math.random() * 3200); };
    loop();
    return () => window.clearTimeout(timer);
  }, [mood, still]);

  // The outfit menu floats above the page (the sidebar clips its contents); click outside or Escape closes it.
  function openMenu() {
    const r = button.current!.getBoundingClientRect();
    setMenu({ left: Math.max(8, Math.min(r.right - 300, window.innerWidth - 308)), bottom: window.innerHeight - r.top + 10 });
  }
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => { if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setMenu(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); button.current?.focus(); } };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [menu]);
  const pick = (id: string | null) => { choose(id); setMenu(null); button.current?.focus(); };

  return (
    <>
      <button ref={button} type="button" onClick={() => (menu ? setMenu(null) : openMenu())} aria-haspopup="dialog" aria-expanded={!!menu}
        title={`${TITLE[mood]} · ${outfit.name}. Click to change the outfit`} aria-label={`Buddy: ${TITLE[mood]}, ${outfit.name}. Change outfit`}
        data-mood={mood} data-outfit={outfit.id}
        className="relative inline-grid shrink-0 place-items-center rounded-full transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ width: size, height: size }}>
        <BuddyArt mood={mood} outfit={outfit} still={still} blink={blink} size={size} />

        <AnimatePresence>
          {mood === "idle" && !still && outfit.ambient === "notes" && (
            <motion.span key="notes" className="pointer-events-none absolute -right-2 -top-2 text-[11px] font-bold leading-none text-sb"
              animate={{ opacity: [0, 1, 0], y: [3, -7], x: [0, 3] }} transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.6 }}>♪</motion.span>
          )}
          {mood === "idle" && !still && outfit.ambient === "steam" && (
            <motion.span key="steam" className="pointer-events-none absolute -right-1 top-1 h-2.5 w-1 rounded-full bg-sb-muted"
              animate={{ opacity: [0, 0.8, 0], y: [2, -6], scaleY: [0.6, 1.2] }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 0.4 }} />
          )}
          {mood === "thinking" && (
            <motion.span key="dots" initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute -right-2 -top-2 flex gap-0.5 rounded-full bg-sb-active px-1 py-0.5">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="h-1 w-1 rounded-full bg-sb-active-fg" animate={still ? {} : { opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </motion.span>
          )}
          {mood === "worried" && (
            <motion.span key="drop" initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 3 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
              className="pointer-events-none absolute right-0 top-1 h-2 w-1.5 rounded-b-full rounded-t-[40%] bg-[#7cc8f5]" />
          )}
          {mood === "happy" && (
            <motion.span key="spark" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 0], scale: [0.4, 1.1, 0.8] }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}
              className="pointer-events-none absolute -right-1.5 -top-1.5 text-[11px] leading-none text-sb">✦</motion.span>
          )}
          {mood === "sleeping" && (
            <motion.span key="z" className="pointer-events-none absolute -right-2 -top-3 text-[10px] font-bold leading-none text-sb-muted"
              animate={still ? { opacity: 1 } : { opacity: [0, 1, 0], y: [2, -6] }} transition={{ duration: 2.4, repeat: Infinity }}>z z</motion.span>
          )}
        </AnimatePresence>
      </button>

      {menu && createPortal(
        <motion.div ref={panel} role="dialog" aria-label="Buddy outfit" initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          className="liquid-glass-sb fixed z-[60] w-[300px] rounded-3xl p-3 text-sb" style={{ left: menu.left, bottom: menu.bottom, transformOrigin: "bottom right" }}>
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-sb-muted">Buddy outfit</p>
          <button type="button" onClick={() => pick(null)} aria-pressed={!pinned}
            className={`mb-2 flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm font-medium transition ${!pinned ? "bg-sb-active text-sb-active-fg" : "hover:bg-sb-hover"}`}>
            <Shuffle size={15} /><span className="flex-1">Change every 5 minutes</span>{!pinned && <Check size={15} />}
          </button>
          <div className="max-h-[min(52vh,360px)] overflow-y-auto pr-1">
            {GROUPS.map((group) => (
              <div key={group} className="mb-2">
                <p className="px-1 pb-1 text-[11px] font-semibold text-sb-muted">{group}</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {OUTFITS.filter((o) => o.group === group).map((o) => {
                    const on = pinned === o.id;
                    return (
                      <button key={o.id} type="button" onClick={() => pick(o.id)} aria-pressed={on} title={o.name} aria-label={o.name}
                        className={`grid aspect-square place-items-center rounded-2xl transition ${on ? "bg-sb-active ring-2 ring-sb-active-fg/40" : "hover:bg-sb-hover"}`}>
                        <BuddyArt mood="idle" outfit={o} still size={34} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 px-1 pt-1 text-[11px] text-sb-muted">
            <span className="truncate">{pinned ? `Wearing: ${outfit.name}` : `Now: ${outfit.name}`}</span>
            <Link href="/settings?section=account#buddy" onClick={() => setMenu(null)} className="shrink-0 font-semibold text-sb hover:underline">All in Settings</Link>
          </div>
        </motion.div>,
        document.body,
      )}
    </>
  );
}
