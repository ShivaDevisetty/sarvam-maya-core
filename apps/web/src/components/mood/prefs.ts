// Home page preferences: shape, defaults and validation. No React, so the server can use it.
export const MOTION_LEVELS = ["full", "reduced"] as const;
export type MotionSetting = (typeof MOTION_LEVELS)[number];

export type DashboardPrefs = {
  mood: string; // the Files › Videos file the Home page plays (Settings calls it Default video); unknown = the newest video
  bar: boolean; // show the info bar
  motion: MotionSetting; // "reduced": the video starts paused
  mascot: boolean; // trial: Drift, the Wobnimo 3D mascot, at the bottom left (HomeMascot)
};

export const DASHBOARD_DEFAULTS: DashboardPrefs = { mood: "", bar: true, motion: "full", mascot: true };

// A file id is checked against the video list on the client; here only its shape.
const MOOD_RE = /^[a-z0-9-]{0,40}$/;

export function toDashboardPrefs(value: unknown, base: DashboardPrefs = DASHBOARD_DEFAULTS): DashboardPrefs {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    mood: typeof v.mood === "string" && MOOD_RE.test(v.mood) ? v.mood : base.mood,
    bar: typeof v.bar === "boolean" ? v.bar : base.bar,
    motion: (MOTION_LEVELS as readonly unknown[]).includes(v.motion) ? (v.motion as MotionSetting) : base.motion,
    mascot: typeof v.mascot === "boolean" ? v.mascot : base.mascot,
  };
}

// A Home page video: a Files › Videos file, named after its file name without the extension.
export type HomeVideo = { id: string; title: string };
export const videoTitle = (fileName: string) => fileName.replace(/\.[^.]+$/, "");
