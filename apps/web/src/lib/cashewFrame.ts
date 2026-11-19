"use client";

import { CASHEW_SETTINGS_KEY, withAppLook, type AppLook } from "./cashewSettings";

// How Settings › About, More, Settings, Activity Log and Backup talk to Cashew in its frame (ADR 0007; back on
// 2026-11-17 at the owner's request, ADR 0019): the page to load, this account's look written into Cashew's saved
// settings before it loads, and the same-origin `{"cashewPage": n}` messages Cashew's patch sends (the page it shows)
// and reads (a page to open), plus `{"cashewOpen": ...}` for its two screens without a page number.
export const CASHEW_FRAME = "/cashew/index.html?embedded=1";

export function applyCashewLook(look: AppLook) {
  try {
    localStorage.setItem(CASHEW_SETTINGS_KEY, withAppLook(localStorage.getItem(CASHEW_SETTINGS_KEY), look));
  } catch {
    /* storage blocked: Cashew opens with its own settings */
  }
}

// A message from this frame's Cashew (same origin, that frame's window, a JSON object), or null for anything else.
type CashewEvent = Pick<MessageEvent, "origin" | "source" | "data">;
function cashewMessage(event: CashewEvent, frame: Pick<HTMLIFrameElement, "contentWindow"> | null): Record<string, unknown> | null {
  if (event.origin !== window.location.origin || !frame?.contentWindow || event.source !== frame.contentWindow || typeof event.data !== "string") return null;
  try {
    const data = JSON.parse(event.data);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

// The page number Cashew says it shows, or null.
export function shownCashewPage(event: CashewEvent, frame: Pick<HTMLIFrameElement, "contentWindow"> | null): number | null {
  const shown = cashewMessage(event, frame)?.cashewPage;
  return typeof shown === "number" && Number.isInteger(shown) ? shown : null;
}

export function openCashewPage(frame: HTMLIFrameElement | null, page: number) {
  frame?.contentWindow?.postMessage(JSON.stringify({ cashewPage: page }), window.location.origin);
}

// Cashew's Settings or Transaction Activity Log, which have no page number: our patch opens them on `{"cashewOpen": ...}`.
export function openCashewScreen(frame: HTMLIFrameElement | null, screen: "settings" | "activity") {
  frame?.contentWindow?.postMessage(JSON.stringify({ cashewOpen: screen }), window.location.origin);
}
