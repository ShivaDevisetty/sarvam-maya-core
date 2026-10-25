import type { ReactNode } from "react";
import clsx from "clsx";

// Cashew's amount with arrows: money in is green with ▲, money out red with ▼ (Material arrow_drop_up / down), and
// anything else plain. The arrow stands in for the sign; screen readers hear "in" or "out".
export function Amount({ children, direction, className }: { children: ReactNode; direction: "in" | "out" | null; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center font-semibold tabular-nums", direction === "in" && "text-income", direction === "out" && "text-expense", className)}>
      {direction && (
        <>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="-ml-1 shrink-0 fill-current">
            <path d={direction === "in" ? "M7 14l5-5 5 5z" : "M7 10l5 5 5-5z"} />
          </svg>
          <span className="sr-only">{direction === "in" ? "in " : "out "}</span>
        </>
      )}
      {children}
    </span>
  );
}
