"use client";

import { useEffect } from "react";
import { playStartupSound } from "./startupSound";

// Hides the startup screen once the app has loaded, but not before it has been up for MIN_MS, so the stag can finish
// forming. The screen also removes itself with CSS after a few seconds, so a script that never runs can't leave it in place.
const MIN_MS = 5300; // the stag forms, the light sweeps across (ends at 4.95 s), then a short beat

export function AppSplashGate() {
  useEffect(() => {
    const splash = document.querySelector<HTMLElement>(".app-splash");
    if (!splash || document.documentElement.dataset.splash === "seen") return;
    const shown = splash.querySelector(".app-splash-body")?.getAnimations()[0]?.currentTime;
    void playStartupSound(typeof shown === "number" ? shown : performance.now()).catch(() => { /* no sound is fine */ });
    let gone = 0;
    const timer = window.setTimeout(() => {
      splash.classList.add("app-splash-leaving");
      try { sessionStorage.setItem("sarvix.splash", "1"); } catch { /* private mode: it just shows again next load */ }
      gone = window.setTimeout(() => { splash.style.display = "none"; }, 400); // after the 0.35 s fade
    }, Math.max(0, MIN_MS - performance.now()));
    return () => { window.clearTimeout(timer); window.clearTimeout(gone); };
  }, []);
  return null;
}
