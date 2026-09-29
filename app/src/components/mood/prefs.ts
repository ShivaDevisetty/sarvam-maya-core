// Dashboard preferences: shape, defaults and validation. No React and no world code, so the server can use it.
export const QUALITY_LEVELS = ["auto", "low", "medium", "high"] as const;
export type QualitySetting = (typeof QUALITY_LEVELS)[number];
export const MOTION_LEVELS = ["full", "reduced"] as const;
export type MotionSetting = (typeof MOTION_LEVELS)[number];

export type DashboardPrefs = {
  mood: string; // "auto", "random" or a world id; also what the Dashboard opens with (Settings calls it Default mood)
  bar: boolean; // show the info bar
  motion: MotionSetting;
  quality: QualitySetting;
};

export const DASHBOARD_DEFAULTS: DashboardPrefs = { mood: "auto", bar: true, motion: "full", quality: "auto" };

// Particle-count multipliers. "auto" starts at high and steps down while the frame rate stays low.
export const QUALITY_SCALE = { low: 0.4, medium: 0.7, high: 1 } as const;

// A world id is checked against the registry on the client; here only its shape, so the server needn't load worlds.
const MOOD_RE = /^[a-z0-9-]{1,40}$/;

export function toDashboardPrefs(value: unknown, base: DashboardPrefs = DASHBOARD_DEFAULTS): DashboardPrefs {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    mood: typeof v.mood === "string" && MOOD_RE.test(v.mood) ? v.mood : base.mood,
    bar: typeof v.bar === "boolean" ? v.bar : base.bar,
    motion: (MOTION_LEVELS as readonly unknown[]).includes(v.motion) ? (v.motion as MotionSetting) : base.motion,
    quality: (QUALITY_LEVELS as readonly unknown[]).includes(v.quality) ? (v.quality as QualitySetting) : base.quality,
  };
}
