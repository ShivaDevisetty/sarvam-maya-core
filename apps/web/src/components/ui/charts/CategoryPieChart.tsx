"use client";

import { useState } from "react";
import { formatAmount } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";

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
  size = 200,
  showLegend = true,
  className = "",
}: CategoryPieChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const display = useDisplay();

  const total = slices.reduce((acc, s) => acc + s.amount, 0);

  if (total <= 0 || slices.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-2xl border border-line bg-surface-muted/40 p-8 text-xs text-muted ${className}`}>
        No category expenses for this period
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.44;
  const innerR = size * 0.28;

  // Calculate SVG arc paths
  let currentAngle = -Math.PI / 2;
  const arcs = slices.map((s) => {
    const fraction = s.amount / total;
    const angle = fraction * 2 * Math.PI;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const isHovered = hoveredId === s.id;
    const effOuterR = isHovered ? outerR + 4 : outerR;

    const x1 = cx + effOuterR * Math.cos(startAngle);
    const y1 = cy + effOuterR * Math.sin(startAngle);
    const x2 = cx + effOuterR * Math.cos(endAngle);
    const y2 = cy + effOuterR * Math.sin(endAngle);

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

    return {
      slice: s,
      d,
      fraction,
      isHovered,
    };
  });

  const activeSlice = hoveredId ? slices.find((s) => s.id === hoveredId) : null;

  return (
    <div className={`flex flex-col items-center gap-6 sm:flex-row sm:items-center ${className}`}>
      {/* SVG Donut */}
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          onMouseLeave={() => setHoveredId(null)}
        >
          {arcs.map((arc) => (
            <path
              key={arc.slice.id}
              d={arc.d}
              fill={arc.slice.color}
              className="cursor-pointer transition-all duration-150"
              opacity={hoveredId && !arc.isHovered ? 0.45 : 1}
              onMouseEnter={() => setHoveredId(arc.slice.id)}
            />
          ))}
        </svg>

        {/* Center label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
            {activeSlice ? activeSlice.name : "Total"}
          </div>
          <div className="text-sm font-bold text-fg">
            {formatAmount(activeSlice ? activeSlice.amount : total, currencySymbol, display, {
              currency: currencyCode,
              short: true,
            })}
          </div>
          {activeSlice && (
            <div className="text-[10px] text-muted">
              {Math.round((activeSlice.amount / total) * 100)}%
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      {showLegend && (
        <div className="min-w-0 flex-1 space-y-2">
          {slices.slice(0, 7).map((s) => {
            const pct = Math.round((s.amount / total) * 100);
            const isHovered = hoveredId === s.id;
            return (
              <div
                key={s.id}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 transition ${
                  isHovered ? "bg-container text-on-container" : "hover:bg-surface-muted"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate text-xs font-medium">{s.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs">
                  <span className="font-semibold text-fg">
                    {formatAmount(s.amount, currencySymbol, display, { currency: currencyCode })}
                  </span>
                  <span className="w-8 text-right text-[11px] text-muted">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
