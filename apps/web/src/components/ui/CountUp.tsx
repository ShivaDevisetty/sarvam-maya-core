"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { isLitePerf } from "@/lib/perfMode";
import { useDisplay } from "@/components/DisplayProvider";

// A number that counts up from 0 the first time it scrolls into view (framer-motion). Later changes glide from
// the old value. Reduced motion, Animations "Off" or Number animation off (Settings > Appearance): shows the final
// value straight away. `format` turns the number into text.
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), duration = 0.9 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const display = useDisplay();
  const still = useReducedMotion() || !display.countUp || display.animations === "off" || isLitePerf();
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(0);

  useEffect(() => {
    if (!inView) return;
    if (still) { setShown(value); from.current = value; return; }
    const controls = animate(from.current, value, { duration, ease: [0.22, 0.7, 0.3, 1], onUpdate: setShown });
    from.current = value;
    return () => controls.stop();
  }, [inView, value, still, duration]);

  // The real value for screen readers; the animated one is visual only. An invisible copy of the final value holds the
  // width in the same grid cell, so a number counting up (₹0 → ₹12,34,56,789) doesn't push its neighbours or rewrap.
  return (
    <span ref={ref} className="inline-grid">
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true" className="invisible [grid-area:1/1]">{format(value)}</span>
      <span aria-hidden="true" className="[grid-area:1/1]">{format(shown)}</span>
    </span>
  );
}
