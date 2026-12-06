import type { ReactNode } from "react";
import clsx from "clsx";
import { AppIcon } from "@/components/icons/AppIcon";

// Sarvix's amount with arrows: money in is green with ▲, money out red with ▼ (Solar's caret, always Bold), and
// anything else plain. The arrow stands in for the sign; screen readers hear "in" or "out".
export function Amount({ children, direction, className }: { children: ReactNode; direction: "in" | "out" | null; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center font-semibold tabular-nums", direction === "in" && "text-income", direction === "out" && "text-expense", className)}>
      {direction && (
        <>
          <AppIcon name={direction === "in" ? "caret-up" : "caret-down"} size={14} className="me-0.5" />
          <span className="sr-only">{direction === "in" ? "in " : "out "}</span>
        </>
      )}
      {children}
    </span>
  );
}
