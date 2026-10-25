"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useDisplay } from "@/components/DisplayProvider";

// A number that counts up from 0 the first time it scrolls into view (framer-motion). Later changes glide from
// the old value. Reduced motion, Animations "Off" or Number animation off (Settings > Appearance): shows the final
// value straight away. `format` turns the number into text.
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), duration = 0.9 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const display = useDisplay();
  const still = useReducedMotion() || !display.countUp || display.animations === "off";
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(0);

  useEffect(() => {
    if (!inView) return;
    if (still) { setShown(value); from.current = value; return; }
    const controls = animate(from.current, value, { duration, ease: [0.22, 0.7, 0.3, 1], onUpdate: setShown });
    from.current = value;
    return () => controls.stop();
  }, [inView, value, still, duration]);

  // The real value for screen readers; the animated one is visual only.
  return <span ref={ref}><span className="sr-only">{format(value)}</span><span aria-hidden="true">{format(shown)}</span></span>;
}
