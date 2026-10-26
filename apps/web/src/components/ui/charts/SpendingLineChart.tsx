"use client";

import { useId, useState } from "react";

export interface SpendingLinePoint {
  label: string;
  date?: string;
  amount: number;
}

export interface SpendingLineChartProps {
  points: SpendingLinePoint[];
  currencySymbol?: string;
  color?: string;
  height?: number;
  className?: string;
}

export function SpendingLineChart({
  points,
  currencySymbol = "$",
  color = "var(--accent)",
  height = 180,
  className = "",
}: SpendingLineChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const gradientId = useId();

  if (!points || points.length === 0) {
    return (
      <div className={`flex items-center justify-center rounded-2xl border border-line bg-surface-muted/40 p-8 text-xs text-muted ${className}`}>
        No spending data for this period
      </div>
    );
  }

  const width = 600;
  const padX = 24;
  const padTop = 32;
  const padBottom = 28;
  const graphW = width - padX * 2;
  const graphH = height - padTop - padBottom;

  const amounts = points.map((p) => p.amount);
  const min = Math.min(0, ...amounts);
  const max = Math.max(1, ...amounts);
  const range = max - min || 1;

  const coords = points.map((p, i) => {
    const x = padX + (points.length === 1 ? graphW / 2 : (i / (points.length - 1)) * graphW);
    const y = padTop + graphH - ((p.amount - min) / range) * graphH;
    return { x, y, p };
  });

  let pathD = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const curr = coords[i];
    const next = coords[i + 1];
    const cpX = (curr.x + next.x) / 2;
    pathD += ` C ${cpX} ${curr.y}, ${cpX} ${next.y}, ${next.x} ${next.y}`;
  }

  const lastCoord = coords[coords.length - 1];
  const firstCoord = coords[0];
  const bottomY = padTop + graphH;
  const fillD = `${pathD} L ${lastCoord.x} ${bottomY} L ${firstCoord.x} ${bottomY} Z`;

  const activePoint = hoverIndex !== null && coords[hoverIndex] ? coords[hoverIndex] : null;

  return (
    <div className={`relative w-full ${className}`}>
      {/* Active tooltip overlay */}
      {activePoint && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-2.5 py-1 text-xs shadow-md transition-all duration-75"
          style={{
            left: `${(activePoint.x / width) * 100}%`,
            top: `${(activePoint.y / height) * 100}%`,
            marginTop: "-8px",
          }}
        >
          <div className="font-semibold text-fg">
            {currencySymbol}
            {activePoint.p.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-muted">{activePoint.p.date || activePoint.p.label}</div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle grid lines */}
        <line x1={padX} y1={padTop} x2={width - padX} y2={padTop} stroke="var(--line)" strokeDasharray="3 3" opacity={0.5} />
        <line x1={padX} y1={padTop + graphH / 2} x2={width - padX} y2={padTop + graphH / 2} stroke="var(--line)" strokeDasharray="3 3" opacity={0.5} />
        <line x1={padX} y1={bottomY} x2={width - padX} y2={bottomY} stroke="var(--line)" opacity={0.6} />

        {/* Area fill */}
        <path d={fillD} fill={`url(#${gradientId})`} />

        {/* Line curve */}
        <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Interactive points */}
        {coords.map((c, i) => (
          <g key={i}>
            <circle
              cx={c.x}
              cy={c.y}
              r={hoverIndex === i ? 5 : 3}
              fill={hoverIndex === i ? color : "var(--surface)"}
              stroke={color}
              strokeWidth={hoverIndex === i ? 3 : 2}
              className="transition-all duration-150"
            />
            {/* Expanded invisible hover trigger */}
            <circle
              cx={c.x}
              cy={c.y}
              r={16}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            />
            {/* Axis labels at intervals */}
            {(i === 0 || i === coords.length - 1 || (coords.length > 5 && i % Math.floor(coords.length / 4) === 0)) && (
              <text
                x={c.x}
                y={height - 8}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
                className="text-muted"
                opacity={0.65}
              >
                {c.p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
