"use client";

import { useEffect, useRef, useState } from "react";
import { toChartStyle, type ChartModule, type ChartStyle } from "./chartStyles";

// The user's saved chart style for one module. Changing it updates the card at once and saves in the background.
export function useChartStyle(module: ChartModule): [ChartStyle, (style: ChartStyle) => void] {
  const [style, setStyle] = useState<ChartStyle>("doughnut");
  // If the user picks a style before the saved one arrives, their choice wins over the late response.
  const touched = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/preferences/chart-style")
      .then((response) => (response.ok ? response.json() : null))
      .then((saved) => { if (!cancelled && saved && !touched.current) setStyle(toChartStyle(saved[module])); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [module]);

  function change(next: ChartStyle) {
    touched.current = true;
    setStyle(next);
    fetch("/api/preferences/chart-style", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ module, style: next }) }).catch(() => undefined);
  }

  return [style, change];
}
