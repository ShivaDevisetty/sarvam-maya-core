"use client";

import { MotionConfig } from "framer-motion";
import type { Animations } from "@/lib/display";

// One switch for the whole app: framer-motion skips transform and layout animations (opacity still fades) when the OS
// asks for reduced motion, or when Settings > Appearance > Animations is Minimal or Off. CSS animations: globals.css.
export function MotionProvider({ animations = "all", children }: { animations?: Animations; children: React.ReactNode }) {
  return <MotionConfig reducedMotion={animations === "all" ? "user" : "always"}>{children}</MotionConfig>;
}
