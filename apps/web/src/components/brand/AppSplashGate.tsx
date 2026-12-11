"use client";

import { useEffect } from "react";
import { playStartupSound } from "./startupSound";

// Hides the startup screen once the app has loaded, but not before it has been up for MIN_MS, so the mark can finish
// settling. A tap, click or key after SKIP_AFTER_MS leaves at once and stops the startup sound. The screen also removes
// itself with CSS after 5 s, so a script that never runs can't leave it in place.
const MIN_MS = 3200; // the mark settles, the light sweeps across (ends at 2.97 s), then a short beat
const SKIP_AFTER_MS = 1000;

export function AppSplashGate() {
  useEffect(() => {
    const splash = document.querySelector<HTMLElement>(".app-splash");
    if (!splash || document.documentElement.dataset.splash === "seen") return;
    const shown = splash.querySelector(".app-splash-body")?.getAnimations()[0]?.currentTime;
    const sound = new AbortController();
    void playStartupSound(typeof shown === "number" ? shown : performance.now(), sound.signal).catch(() => { /* no sound is fine */ });
    let gone = 0, left = false;
    const leave = () => {
      if (left) return;
      left = true;
      window.clearTimeout(timer);
      unlisten();
      splash.classList.add("app-splash-leaving");
      try { sessionStorage.setItem("sarvix.splash", "1"); } catch { /* private mode: it just shows again next load */ }
      gone = window.setTimeout(() => { splash.style.display = "none"; }, 400); // after the 0.35 s fade
    };
    // performance.now() counts from the page's start, like MIN_MS: the splash has been up that long.
    const skip = () => { if (performance.now() < SKIP_AFTER_MS) return; sound.abort(); leave(); };
    const unlisten = () => { splash.removeEventListener("click", skip); window.removeEventListener("keydown", skip); };
    // click, not pointerdown: the tap's click then lands on the splash itself, never on what is underneath it.
    splash.addEventListener("click", skip);
    window.addEventListener("keydown", skip);
    const timer = window.setTimeout(leave, Math.max(0, MIN_MS - performance.now()));
    return () => { window.clearTimeout(timer); window.clearTimeout(gone); unlisten(); };
  }, []);
  return null;
}
