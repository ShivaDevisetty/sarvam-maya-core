"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotionConfig } from "framer-motion";
import type { AnimationItem } from "lottie-web";
import { AppIcon } from "@/components/icons/AppIcon";
import { useDisplay } from "@/components/DisplayProvider";
import { EASE_OUT, SPRING_CELEBRATE } from "@/lib/motion";
import { isLitePerf } from "@/lib/perfMode";

// A party for a rare moment (ADR 0029, P06, M19): shown only for something that really just happened, such as a
// savings goal reached. The badge winds up a little first (M07, 6%), then the original Lottie animation plays
// (public/lottie/goal-reached.json, drawn by scripts/make-goal-lottie.py, recoloured to the account's accent), and the
// words follow 60 ms behind (M11). It never blocks: it doesn't take focus, a tap dismisses it, and it leaves by itself.
// With reduced motion, Animations off or a slow device it's a still card with a check. Screen readers hear the line.
const SHOW_MS = 2600;

export function Celebration({ title, line, onDone }: { title: string; line: string; onDone: () => void }) {
  const reduce = useReducedMotionConfig();
  const display = useDisplay();
  const still = !!reduce || display.animations === "off" || isLitePerf();
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState(false); // the status region exists first, then the words arrive: screen readers announce a change

  useEffect(() => {
    const say = window.setTimeout(() => setSaid(true), 50);
    const done = window.setTimeout(onDone, SHOW_MS);
    return () => { window.clearTimeout(say); window.clearTimeout(done); };
  }, [onDone]);

  useEffect(() => {
    if (still || !box.current) return;
    let anim: AnimationItem | undefined;
    let cancelled = false;
    // The light build: SVG only and no expressions, so it never evaluates code (the CSP stays strict). Loaded only now.
    const wait = window.setTimeout(() => {
      import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
        if (cancelled || !box.current) return;
        anim = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: false, autoplay: true, path: "/lottie/goal-reached.json" });
        anim.addEventListener("data_failed", () => setFailed(true));
      }, () => setFailed(true));
    }, 90); // after the wind-up
    return () => { cancelled = true; window.clearTimeout(wait); anim?.destroy(); };
  }, [still]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[65] grid place-items-center p-6">
      <motion.button type="button" onClick={onDone} aria-label={`${title}. ${line}. Dismiss`}
        initial={still ? { opacity: 0 } : { opacity: 0, scale: 1 }}
        animate={still ? { opacity: 1 } : { opacity: 1, scale: [1, 0.94, 1] }}
        transition={still ? { duration: 0.12 } : { opacity: { duration: 0.12 }, scale: { duration: 0.32, times: [0, 0.3, 1], ease: EASE_OUT } }}
        className="liquid-glass pointer-events-auto flex w-full max-w-xs flex-col items-center gap-1 rounded-card px-6 pb-6 pt-4 text-center">
        <div className="sx-lottie grid h-40 w-40 place-items-center" aria-hidden>
          {still || failed
            ? <span className="grid h-20 w-20 place-items-center rounded-full bg-container text-on-container"><AppIcon name="check" size={40} /></span>
            : <div ref={box} className="h-40 w-40" />}
        </div>
        <span role="status" className="sr-only">{said ? `${title}: ${line}` : ""}</span>
        <motion.span aria-hidden className="flex flex-col gap-0.5"
          initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_CELEBRATE, delay: 0.06 + 0.09 }}>
          <span className="text-xl font-semibold">{title}</span>
          <span className="text-sm text-muted [overflow-wrap:anywhere]">{line}</span>
        </motion.span>
      </motion.button>
    </div>
  );
}
