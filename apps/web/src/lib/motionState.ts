// Pure motion logic shared by the web components (ADR 0029), checked by `npm run check:motionstate`. No imports, so
// the check runs under plain ts-node; the Flutter client mirrors each rule (apps/mobile/lib/theme/motion_state.dart).

// O05: an overlay (sheet, drawer, menu) is in exactly one of these states. Opening while it closes turns it round from
// where it is; a second close while closing changes nothing, so an exit can't run twice.
export type OverlayState = "idle" | "opening" | "open" | "closing";
export type OverlayEvent = "open" | "opened" | "close" | "closed";
export function overlayStep(state: OverlayState, event: OverlayEvent): OverlayState {
  switch (event) {
    case "open": return state === "idle" || state === "closing" ? "opening" : state;
    case "opened": return state === "opening" ? "open" : state;
    case "close": return state === "opening" || state === "open" ? "closing" : state;
    case "closed": return state === "closing" ? "idle" : state;
  }
}

// O38: from measured frame times (ms between frames while something moves), whether this device keeps up. "lite" drops
// decoration (the aurora wash, staggers, count-ups, celebrations) and keeps every function. Too few samples: no verdict.
export const PERF_MIN_SAMPLES = 30;
export function perfVerdict(frames: number[]): "full" | "lite" | null {
  const usable = frames.filter((f) => f > 0 && f < 1000); // a hidden tab pauses frames; those gaps aren't jank
  if (usable.length < PERF_MIN_SAMPLES) return null;
  const sorted = [...usable].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  // A steady 30 Hz (Low Power Mode or a battery saver caps frames) is the device saving power, not struggling.
  const spread = sorted[Math.floor(sorted.length * 0.75)] - sorted[Math.floor(sorted.length * 0.25)];
  if (median >= 30 && median <= 36 && spread < 4) return "full";
  const slow = usable.filter((f) => f > 34).length / usable.length; // slower than 30 fps
  return median > 25 || slow > 0.25 ? "lite" : "full";
}

// M19: which goals to celebrate. Only a goal this device saw below its target and now sees at or above it: never one
// that was already reached when first seen, so nothing is celebrated that didn't just happen. One at a time: if two were
// reached together, the second stays "short" here so it gets its own moment next time.
export type GoalSeen = Record<string, boolean>; // goal id → reached when last seen
export function newlyReached(seen: GoalSeen, goals: { id: string; reached: boolean }[]): { celebrate: string[]; next: GoalSeen } {
  const next: GoalSeen = {};
  const celebrate: string[] = [];
  for (const g of goals) {
    const now = g.reached && seen[g.id] === false;
    if (now && celebrate.length) { next[g.id] = false; continue; } // its turn comes next time
    if (now) celebrate.push(g.id);
    next[g.id] = g.reached;
  }
  return { celebrate, next };
}

// O27: move one item up or down (the keyboard and button alternative to dragging); out of range returns the same list.
export function moveBy<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
