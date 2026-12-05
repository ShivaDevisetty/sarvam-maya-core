"use client";

import { useEffect } from "react";
import { perfVerdict } from "./motionState";

// O38 (ADR 0029): measure this device instead of guessing. Shortly after the app opens, time about two seconds of
// frames; if it can't keep up (lib/motionState.ts perfVerdict), mark <html data-perf="lite">, which drops decoration
// only: the aurora wash, looping ornaments, card staggers, count-ups and celebrations (theme/sarvix.css). Every
// control and every number still works. The verdict lasts for this tab's session, so it's measured once.
const KEY = "sarvix.perf";

export function isLitePerf(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.perf === "lite";
}

export function usePerfMode() {
  useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(KEY); } catch { /* private mode */ }
    if (saved) {
      if (saved === "lite") document.documentElement.dataset.perf = "lite";
      return;
    }
    const frames: number[] = [];
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      if (last) frames.push(t - last);
      last = t;
      if (frames.length < 120) { raf = requestAnimationFrame(tick); return; }
      const verdict = perfVerdict(frames);
      if (!verdict) return;
      if (verdict === "lite") document.documentElement.dataset.perf = "lite";
      try { sessionStorage.setItem(KEY, verdict); } catch { /* private mode */ }
    };
    // After the first paint and hydration settle, so loading the page isn't mistaken for a slow device.
    const start = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, 1500);
    return () => { window.clearTimeout(start); cancelAnimationFrame(raf); };
  }, []);
}
