"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useDisplay } from "@/components/DisplayProvider";

// Opening a module (ADR 0024, motion 5/10): every page fades in over 0.25 s, and its cards rise one after another
// (theme/sarvix.css). A template, unlike the layout, mounts afresh on each navigation, so this runs per page while the
// frame (top bar, rail) stays put. Only opacity here: a transform would make fixed-position children (the + button,
// sheets) move with the page while it animates. The cards rise only while `data-page-enter` is set, the first 0.8 s,
// so forms, filtered lists and new rows that appear later don't. Settings › Animations Off shows the page at once.
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  const { animations } = useDisplay();
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setEntering(false), 800);
    return () => window.clearTimeout(t);
  }, []);
  if (animations === "off") return <>{children}</>;
  return (
    <motion.div data-page-enter={entering ? "" : undefined} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
      {children}
    </motion.div>
  );
}
