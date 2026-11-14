"use client";

import { useEffect, useRef } from "react";

// Saves the latest value `delay` ms after the last change (one request for a burst of changes, so replies can't land
// out of order), and straight away, with keepalive so the request outlives the page, when the page is hidden or closed
// or the component goes away. `cancel` drops an unsent value and resolves once any save already sent has finished
// (a reset waits for it, so the save can't land after the reset). Home's layout and the sidebar's width (ADR 0018).
export function useDebouncedSave<T>(delay: number, send: (value: T, keepalive: boolean) => Promise<unknown>) {
  const timer = useRef(0);
  const pending = useRef<T | null>(null);
  const inflight = useRef<Promise<unknown>>(Promise.resolve());
  const sendRef = useRef(send);
  sendRef.current = send;

  const flush = (keepalive: boolean) => {
    window.clearTimeout(timer.current);
    const value = pending.current;
    pending.current = null;
    if (value !== null) inflight.current = sendRef.current(value, keepalive).catch(() => undefined);
  };

  useEffect(() => {
    const leaving = () => { if (pending.current !== null) flush(true); };
    const hidden = () => { if (document.visibilityState === "hidden") leaving(); };
    window.addEventListener("pagehide", leaving);
    document.addEventListener("visibilitychange", hidden);
    return () => { leaving(); window.removeEventListener("pagehide", leaving); document.removeEventListener("visibilitychange", hidden); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    schedule: (value: T) => {
      pending.current = value;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(false), delay);
    },
    cancel: () => {
      window.clearTimeout(timer.current);
      pending.current = null;
      return inflight.current;
    },
  };
}
