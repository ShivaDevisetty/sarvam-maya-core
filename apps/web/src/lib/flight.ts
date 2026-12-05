"use client";

import { isLitePerf } from "./perfMode";

// "Show where it went" (ADR 0029, P06, M12): after a save the server confirmed, a small dot in the accent colour flies
// from the button that saved it to the navigation item where the thing now lives, on a gentle arc, and that item gives
// a small bump as it lands. Under half a second; a decoration only (aria-hidden, no focus moves). With reduced motion,
// Animations off or a slow device, the item only bumps, or nothing happens if it isn't on screen.
const FLIGHT_MS = 480;

function visible(selector: string): HTMLElement | null {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return el;
  }
  return null;
}

function bump(el: HTMLElement) {
  el.classList.remove("sx-bump");
  void el.offsetWidth; // restart the animation if it's still running
  el.classList.add("sx-bump");
  window.setTimeout(() => el.classList.remove("sx-bump"), 320);
}

export function showWhereItWent(from: Element | null, route: string) {
  if (typeof window === "undefined") return;
  const target = visible(`a[href="${route}"]`);
  if (!target) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-motion="off"]') !== null || isLitePerf();
  const start = from?.getBoundingClientRect();
  if (calm || !start || start.width === 0 || typeof target.animate !== "function") return bump(target);

  const end = target.getBoundingClientRect();
  const a = { x: start.left + start.width / 2, y: start.top + start.height / 2 };
  const b = { x: end.left + end.width / 2, y: end.top + end.height / 2 };
  // The arc's control point sits above the straight line, so the dot rises a little before it drops into place.
  const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - Math.max(60, Math.abs(a.x - b.x) * 0.25) };
  const frames: Keyframe[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t ** 2 * b.x;
    const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t ** 2 * b.y;
    frames.push({ transform: `translate(${x - 6}px, ${y - 6}px) scale(${1 - t * 0.4})`, opacity: t > 0.85 ? (1 - t) / 0.15 : 1 });
  }
  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.className = "pointer-events-none fixed left-0 top-0 z-[70] h-3 w-3 rounded-full bg-accent";
  document.body.appendChild(dot);
  const run = dot.animate(frames, { duration: FLIGHT_MS, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  run.onfinish = () => { dot.remove(); bump(target); };
  run.oncancel = () => dot.remove();
}
