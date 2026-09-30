"use client";

import { useEffect, useRef, useState } from "react";

// What the app is doing right now, for the sidebar buddy. Watches the app's own /api/ requests by wrapping
// window.fetch once: every request passes through unchanged; the wrapper only reports start and end.
export type BuddyMood = "idle" | "thinking" | "happy" | "worried" | "sleeping";

type FetchEvent = { kind: "start" | "end"; id: number; mutation: boolean; status?: number; aborted?: boolean };
const listeners = new Set<(event: FetchEvent) => void>();
// Background polling and auth checks are not "work the user asked for".
const IGNORED = /^\/api\/(system|auth)(\/|$)/;

function installFetchWatch() {
  const w = window as typeof window & { __buddyFetch?: boolean };
  if (w.__buddyFetch) return;
  w.__buddyFetch = true;
  const original = window.fetch.bind(window);
  let seq = 0;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/") || IGNORED.test(url.pathname)) return original(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const event = { id: ++seq, mutation: method !== "GET" && method !== "HEAD" };
    listeners.forEach((l) => l({ kind: "start", ...event }));
    try {
      const response = await original(input, init);
      listeners.forEach((l) => l({ kind: "end", ...event, status: response.status }));
      return response;
    } catch (error) {
      listeners.forEach((l) => l({ kind: "end", ...event, status: 0, aborted: (error as Error)?.name === "AbortError" }));
      throw error;
    }
  };
}

const THINK_AFTER_MS = 350; // quick requests don't make it look busy
const HAPPY_MS = 1600;
const WORRIED_MS = 3000;
const IDLE_SLEEP_MS = 5 * 60_000;
const NIGHT_SLEEP_MS = 60_000;
const isNight = () => { const h = new Date().getHours(); return h >= 23 || h < 6; };

// Priority: worried > happy > thinking > sleeping > idle.
export function useAppActivity(): BuddyMood {
  const [pending, setPending] = useState(0);
  const [slow, setSlow] = useState(false);
  const [flash, setFlash] = useState<"happy" | "worried" | null>(null);
  const [asleep, setAsleep] = useState(false);
  const starts = useRef(new Map<number, number>());
  const lastActive = useRef(Date.now());

  useEffect(() => {
    installFetchWatch();
    let flashTimer = 0;
    const show = (mood: "happy" | "worried", ms: number) => { window.clearTimeout(flashTimer); setFlash(mood); flashTimer = window.setTimeout(() => setFlash(null), ms); };
    const onFetch = (e: FetchEvent) => {
      lastActive.current = Date.now();
      setAsleep(false);
      if (e.kind === "start") { starts.current.set(e.id, Date.now()); setPending(starts.current.size); return; }
      starts.current.delete(e.id);
      setPending(starts.current.size);
      if (e.aborted) return;
      const failed = e.status === 0 || (e.status ?? 0) >= 500 || (e.mutation && (e.status ?? 0) >= 400);
      if (failed) show("worried", WORRIED_MS);
      else if (e.mutation) show("happy", HAPPY_MS);
    };
    listeners.add(onFetch);

    const wake = () => { lastActive.current = Date.now(); setAsleep(false); };
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    // One slow timer covers "still busy after 350 ms" and "time to doze off".
    const tick = window.setInterval(() => {
      const now = Date.now();
      setSlow([...starts.current.values()].some((t) => now - t > THINK_AFTER_MS));
      const quiet = now - lastActive.current;
      setAsleep(quiet > IDLE_SLEEP_MS || (isNight() && quiet > NIGHT_SLEEP_MS));
    }, 250);

    return () => { listeners.delete(onFetch); window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); window.clearInterval(tick); window.clearTimeout(flashTimer); };
  }, []);

  if (flash) return flash;
  if (pending > 0 && slow) return "thinking";
  return asleep ? "sleeping" : "idle";
}
