"use client";

// Right-to-left layout (ADR 0029, U14): Settings › Region & Formats › Text direction sets <html dir>. Most layout
// follows by itself (logical classes such as ms-, pe-, start-, text-start, `check:rtl`); this is for the few things that
// move or measure in screen pixels, such as a drawer's slide or an edge swipe.
export const isRtl = () => typeof document !== "undefined" && document.documentElement.dir === "rtl";

// A screen x measured from the leading edge: the left in left-to-right, the right in right-to-left.
export const fromLeading = (x: number) => (isRtl() ? window.innerWidth - x : x);
