"use client";

import { MotionConfig } from "framer-motion";

// One switch for the whole app: when the OS asks for reduced motion, framer-motion skips transform and
// layout animations (opacity still fades). CSS animations are covered in globals.css.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
