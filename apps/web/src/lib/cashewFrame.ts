"use client";

import { CASHEW_SETTINGS_KEY, withAppLook, type AppLook } from "./cashewSettings";

// How the dashboard talks to Budget (Cashew in its frame, ADR 0007), shared by the Budget page and Settings › Budget
// tools: the page to load, this account's look written into Cashew's saved settings before it loads, and the
// same-origin `{"cashewPage": n}` messages Cashew's patch sends (the page it shows) and reads (a page to open).
export const CASHEW_FRAME = "/cashew/index.html?embedded=1";

export function applyCashewLook(look: AppLook) {
  try {
    localStorage.setItem(CASHEW_SETTINGS_KEY, withAppLook(localStorage.getItem(CASHEW_SETTINGS_KEY), look));
  } catch {
    /* storage blocked: Cashew opens with its own settings */
  }
}

// The page number Cashew says it shows, or null when the message isn't Cashew's (another origin, another frame, not ours).
export function shownCashewPage(event: MessageEvent, frame: HTMLIFrameElement | null): number | null {
  if (event.origin !== window.location.origin || event.source !== frame?.contentWindow || typeof event.data !== "string") return null;
  try {
    const shown = JSON.parse(event.data)?.cashewPage;
    return Number.isInteger(shown) ? shown : null;
  } catch {
    return null;
  }
}

export function openCashewPage(frame: HTMLIFrameElement | null, page: number) {
  frame?.contentWindow?.postMessage(JSON.stringify({ cashewPage: page }), window.location.origin);
}
