"use client";

import { useMemo, useState } from "react";
import { formatAmount } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";
import { ExpenseIcon } from "@/lib/expenseIcons";
import { Chip } from "@/components/expenses/Chip";

// Cashew signature circular category donut pie chart:
// - Colored category arc wedges
// - Dual-ring inner depth
// - Outer circular category badges with Cashew pictures/icons positioned along slice midpoints
// - Interactive hover elevation, center metrics, and synchronized legend

export interface CategorySlice {
  id: string;
  name: string;
  amount: number;
  color: string;
  icon?: string;
}

export interface CategoryPieChartProps {
  slices: CategorySlice[];
  currencySymbol?: string;
  currencyCode?: string;
  size?: number;
  showLegend?: boolean;
  className?: string;
}

export function CategoryPieChart({
  slices,
  currencySymbol = "$",
  currencyCode = "USD",
  size = 280,
  showLegend = true,
  className = "",
}: CategoryPieChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const display = useDisplay();

  const total = useMemo(() => slices.reduce((acc, s) => acc + s.amount, 0), [slices]);

  // Sort slices by amount descending for a clean, natural Cashew progression
  const sortedSlices = useMemo(() => {
    return [...slices].sort((a, b) => b.amount - a.amount);
  }, [slices]);

  if (total <= 0 || sortedSlices.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-2xl border border-line bg-surface-muted/40 p-8 text-xs text-muted ${className}`}>
        No category expenses for this period
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.38;
  const innerR = size * 0.23;
  const innerTrackR = innerR - 6;
  const badgeCenterR = outerR; // Badge center sits directly on outer boundary
  const badgeSize = size >= 260 ? 36 : 30;

  // Compute geometry for each slice
  let currentAngle = -Math.PI / 2; // Start at 12 o'clock
  const arcData = sortedSlices.map((s) => {
    const fraction = s.amount / total;
    const angle = fraction * 2 * Math.PI;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    const midAngle = startAngle + angle / 2;
    currentAngle = endAngle;

    const isHovered = hoveredId === s.id;
    const effOuterR = isHovered ? outerR + 6 : outerR;

    // Outer arc endpoints
    const x1 = cx + effOuterR * Math.cos(startAngle);
    const y1 = cy + effOuterR * Math.sin(startAngle);
    const x2 = cx + effOuterR * Math.cos(endAngle);
    const y2 = cy + effOuterR * Math.sin(endAngle);

    // Inner arc endpoints
    const ix1 = cx + innerR * Math.cos(endAngle);
    const iy1 = cy + innerR * Math.sin(endAngle);
    const ix2 = cx + innerR * Math.cos(startAngle);
    const iy2 = cy + innerR * Math.sin(startAngle);

    const largeArc = angle > Math.PI ? 1 : 0;

    const d = `
      M ${x1} ${y1}
      A ${effOuterR} ${effOuterR} 0 ${largeArc} 1 ${x2} ${y2}
      L ${ix1} ${iy1}
      A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2}
      Z
    `;

    // Badge coordinate
    const badgeX = cx + badgeCenterR * Math.cos(midAngle);
    const badgeY = cy + badgeCenterR * Math.sin(midAngle);

    // Display badge if slice is at least 3.8% of total, or if hovered
    const showBadge = fraction >= 0.038 || isHovered;

    return {
      slice: s,
      d,
      fraction,
      midAngle,
      badgeX,
      badgeY,
      showBadge,
      isHovered,
    };
  });

  const activeSlice = hoveredId ? sortedSlices.find((s) => s.id === hoveredId) : null;

  return (
    <div className={`flex flex-col items-center gap-6 lg:flex-row lg:items-center ${className}`}>
      {/* Donut Chart with Category Badges */}
      <div className="relative shrink-0 select-none" style={{ width: size, height: size }}>
        {/* SVG Arcs */}
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          onMouseLeave={() => setHoveredId(null)}
        >
          {/* Dual-ring inner depth track */}
          <circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="none"
            stroke="var(--surface-muted)"
            strokeWidth={innerR - innerTrackR}
            opacity={0.7}
          />
          <circle
            cx={cx}
            cy={cy}
            r={innerTrackR}
            fill="none"
            stroke="var(--line)"
            strokeWidth={1}
            opacity={0.4}
          />

          {/* Slices */}
          {arcData.map((arc) => (
            <path
              key={arc.slice.id}
              d={arc.d}
              fill={arc.slice.color}
              className="cursor-pointer transition-all duration-200"
              opacity={hoveredId && !arc.isHovered ? 0.35 : 1}
              onMouseEnter={() => setHoveredId(arc.slice.id)}
            />
          ))}
        </svg>

        {/* Outer Circular Category Badges positioned at each slice's angle */}
        <div className="pointer-events-none absolute inset-0 overflow-visible">
          {arcData.map((arc) => {
            if (!arc.showBadge) return null;
            const isHovered = arc.isHovered;
            const iconName = arc.slice.icon || arc.slice.name.toLowerCase();

            return (
              <button
                key={`badge-${arc.slice.id}`}
                type="button"
                onMouseEnter={() => setHoveredId(arc.slice.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setHoveredId(arc.slice.id)}
                aria-label={arc.slice.name}
                className="pointer-events-auto absolute grid place-items-center rounded-full transition-transform duration-200 ease-out focus:outline-none"
                style={{
                  width: badgeSize,
                  height: badgeSize,
                  left: arc.badgeX - badgeSize / 2,
                  top: arc.badgeY - badgeSize / 2,
                  backgroundColor: `color-mix(in srgb, ${arc.slice.color} 26%, var(--surface))`,
                  borderColor: arc.slice.color,
                  borderWidth: isHovered ? "3px" : "2.5px",
                  borderStyle: "solid",
                  boxShadow: isHovered
                    ? `0 6px 18px color-mix(in srgb, ${arc.slice.color} 35%, transparent)`
                    : "0 2px 8px rgba(0,0,0,0.12)",
                  transform: isHovered ? "scale(1.2)" : "scale(1)",
                  zIndex: isHovered ? 30 : 20,
                }}
              >
                <ExpenseIcon name={iconName} size={Math.round(badgeSize * 0.54)} />
              </button>
            );
          })}
        </div>

        {/* Center Hole Metrics */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
          {activeSlice ? (
            <div className="animate-in fade-in duration-150 flex flex-col items-center">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeSlice.color }} />
                <span className="max-w-[90px] truncate">{activeSlice.name}</span>
              </div>
              <div className="text-base font-extrabold text-fg sm:text-lg">
                {formatAmount(activeSlice.amount, currencySymbol, display, {
                  currency: currencyCode,
                  short: true,
                })}
              </div>
              <div className="rounded-full bg-container px-2 py-0.5 text-[10px] font-bold text-on-container">
                {Math.round((activeSlice.amount / total) * 100)}%
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Total</div>
              <div className="text-base font-extrabold text-fg sm:text-lg">
                {formatAmount(total, currencySymbol, display, {
                  currency: currencyCode,
                  short: true,
                })}
              </div>
              <div className="text-[10px] font-medium text-muted">
                {sortedSlices.length} {sortedSlices.length === 1 ? "category" : "categories"}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Synchronized Legend with Cashew Chips */}
      {showLegend && (
        <div className="min-w-0 flex-1 space-y-1.5 w-full">
          {sortedSlices.slice(0, 8).map((s) => {
            const pct = Math.round((s.amount / total) * 100);
            const isHovered = hoveredId === s.id;
            return (
              <div
                key={s.id}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setHoveredId(hoveredId === s.id ? null : s.id)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2 transition-all duration-150 ${
                  isHovered
                    ? "bg-container text-on-container shadow-sm scale-[1.01]"
                    : "hover:bg-surface-muted/60"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Chip icon={s.icon || s.name} color={s.color} size={28} />
                  <span className="truncate text-xs font-semibold">{s.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 text-xs">
                  <span className="font-bold text-fg">
                    {formatAmount(s.amount, currencySymbol, display, { currency: currencyCode })}
                  </span>
                  <span className={`w-8 text-right text-[11px] font-medium ${isHovered ? "text-on-container" : "text-muted"}`}>
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
