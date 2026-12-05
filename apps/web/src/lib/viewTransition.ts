"use client";

import { isLitePerf } from "./perfMode";

// "Cards that open" (ADR 0029, P06, O16): a tapped card grows into the page it opens, with the browser's View
// Transitions API (matched geometry: the card is the old snapshot, the page panel the new one, under one name). Where
// the API is missing, or with reduced motion, Animations off or a slow device, it's a plain navigation. The screen
// never waits long for it: if the new page hasn't arrived within 700 ms the transition runs to whatever is there.
const NAME = "sx-card";
const WAIT_MS = 700;

type ViewTransitionDoc = Document & { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } };

export function openFromCard(card: HTMLElement, route: string, navigate: () => void): boolean {
  const doc = document as ViewTransitionDoc;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-motion="off"]') !== null || isLitePerf();
  if (!doc.startViewTransition || calm) return false;
  card.style.viewTransitionName = NAME; // the old snapshot: only the card carries the name
  const transition = doc.startViewTransition(async () => {
    card.style.viewTransitionName = "";
    document.documentElement.dataset.vt = "card"; // the new snapshot: the page panel (theme/sarvix.css)
    navigate();
    await new Promise<void>((resolve) => {
      const started = performance.now();
      const check = () => {
        if (window.location.pathname === route || performance.now() - started > WAIT_MS) requestAnimationFrame(() => resolve());
        else requestAnimationFrame(check);
      };
      check();
    });
  });
  transition.finished.finally(() => { delete document.documentElement.dataset.vt; });
  return true;
}
