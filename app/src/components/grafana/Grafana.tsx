"use client";

import { useRef, useState } from "react";
import s from "./grafana.module.css";

// A small Grafana look-alike kit (panels, stat/time series/gauge/bar gauge/donut/table) for the money overviews.
// Dark Grafana theme by default (Banking); add gs.app next to gs.dash for the app's own light cards (Expenses).
// Pure SVG + CSS: no chart library, light enough for the Pi.

export const G = { green: "#73bf69", yellow: "#fade2a", orange: "#ff9830", red: "#f2495c", blue: "#5794f2", purple: "#b877d9", teal: "#5ac4be" };
export const GBG = { green: "#37872d", red: "#c4162a", blue: "#1f60c4", orange: "#fa6400", purple: "#8f3bb8", yellow: "#c99b00", grey: "#2c3235" };
export const gs = s;

export function Dashboard({ folder, title, children, bar }: { folder: string; title: string; children: React.ReactNode; bar?: React.ReactNode }) {
  return (
    <div className={s.dash}>
      <div className={s.bar}>
        <span className={s.logo} aria-hidden />
        <span className={s.crumb}>{folder} / <b>{title}</b></span>
        {bar}
      </div>
      {children}
    </div>
  );
}

export function Variable({ label, children }: { label: string; children: React.ReactNode }) {
  return <span className={s.var}><span>{label}</span>{children}</span>;
}

const span = (n: number) => s[`s${n}` as keyof typeof s] ?? "";

export function Panel({ title, w = 12, hint, children, className = "", style }: { title: string; w?: number; hint?: React.ReactNode; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={`${s.panel} ${span(w)} ${className}`} style={style} aria-label={title}>
      <div className={s.ph}>{title}{hint && <small>{hint}</small>}</div>
      <div className={s.pb}>{children}</div>
    </section>
  );
}

// Stat panel with a coloured background (Grafana "background" colour mode).
export function Stat({ title, value, sub, bg, w = 3 }: { title: string; value: React.ReactNode; sub?: React.ReactNode; bg: string; w?: number }) {
  return (
    <section className={`${s.panel} ${s.stat} ${span(w)}`} style={{ background: bg }} aria-label={title}>
      <div className={s.ph}>{title}</div>
      <div className={s.statValue} style={w <= 2 ? { fontSize: "clamp(16px, 1.55vw, 24px)" } : undefined}>{value}</div>
      <div className={s.statSub}>{sub}</div>
    </section>
  );
}

export type Series = { name: string; color: string; values: number[]; dashed?: boolean; fill?: boolean };

// Time series with grid, y-axis ticks, legend and a hover crosshair + tooltip (all series at that point).
export function TimeSeries({ labels, series, format, height = 180 }: { labels: string[]; series: Series[]; format: (v: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const W = 600, H = height, L = 52, R = 8, T = 10, B = 22;
  const all = series.flatMap((x) => x.values);
  const min = Math.min(0, ...all), max = Math.max(1, ...all);
  const step = niceStep((max - min) / 4);
  const top = Math.ceil(max / step) * step, bottom = Math.floor(min / step) * step;
  const x = (i: number) => L + (labels.length <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v: number) => T + ((top - v) / (top - bottom || 1)) * (H - T - B);
  const ticks: number[] = [];
  for (let v = bottom; v <= top + step / 2; v += step) ticks.push(v);
  const onMove = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (labels.length - 1));
    setHover(i >= 0 && i < labels.length ? i : null);
  };
  return (
    <div ref={box} className="relative" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={series.map((x) => x.name).join(", ")}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} style={{ stroke: "var(--g-grid)" }} /><text x={L - 6} y={y(t) + 3} textAnchor="end" className={s.axis}>{compact(t)}</text></g>)}
        {labels.map((l, i) => <text key={l + i} x={x(i)} y={H - 6} textAnchor="middle" className={s.axis}>{l}</text>)}
        {series.map((ser) => {
          const pts = ser.values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
          return <g key={ser.name}>
            {ser.fill && <polygon points={`${x(0)},${y(Math.max(0, bottom))} ${pts} ${x(ser.values.length - 1)},${y(Math.max(0, bottom))}`} fill={ser.color} opacity=".12" />}
            <polyline points={pts} fill="none" stroke={ser.color} strokeWidth="2" strokeDasharray={ser.dashed ? "6 4" : undefined} vectorEffect="non-scaling-stroke" />
            {ser.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 4 : 0} fill={ser.color} />)}
          </g>;
        })}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} style={{ stroke: "var(--g-cross)" }} strokeDasharray="3 3" />}
      </svg>
      {hover !== null && (
        <div className={s.tip} style={{ left: `min(calc(${(x(hover) / W) * 100}% + 10px), calc(100% - 170px))`, top: 8 }}>
          <b>{labels[hover]}</b>
          {series.map((ser) => <div key={ser.name}><span style={{ color: ser.color }}>━</span> {ser.name}: <b style={{ display: "inline", color: "inherit", fontWeight: 600 }}>{format(ser.values[hover] ?? 0)}</b></div>)}
        </div>
      )}
      <div className={s.legend}>{series.map((ser) => <span key={ser.name}><i style={{ background: ser.color }} />{ser.name}</span>)}</div>
    </div>
  );
}

// Semi-circle gauge with threshold colour.
export function Gauge({ pct, label, color }: { pct: number; label: string; color: string }) {
  const p = Math.max(0, Math.min(1, pct));
  const a = Math.PI * (1 - p), cx = 60, cy = 62, r = 48;
  return (
    <svg viewBox="0 0 120 74" width="100%" height="110" role="img" aria-label={label}>
      <path d={`M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" style={{ stroke: "var(--g-track)" }} strokeWidth="11" />
      {p > 0 && <path d={`M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r * Math.cos(a)} ${cy - r * Math.sin(a)}`} fill="none" stroke={color} strokeWidth="11" />}
      <text x={cx} y={cy - 4} textAnchor="middle" fill={color} fontSize="20" fontWeight="500">{label}</text>
    </svg>
  );
}

// LCD bar gauge rows.
export function BarGauge({ rows }: { rows: { name: string; pct: number; value: string; color: string }[] }) {
  return <div>{rows.map((r) => (
    <div key={r.name} className={s.bgRow}>
      <span className="truncate" title={r.name}>{r.name}</span>
      <span className={s.lcd}><i style={{ width: `${Math.max(1.5, Math.min(100, r.pct * 100))}%`, color: r.color }} /></span>
      <span className={s.bgVal} style={{ color: r.color }}>{r.value}</span>
    </div>
  ))}</div>;
}

// Donut with a legend (name, value, share).
export function Donut({ slices, format }: { slices: { name: string; value: number; color: string }[]; format: (v: number) => string }) {
  const total = slices.reduce((t, x) => t + Math.max(0, x.value), 0);
  const C = 2 * Math.PI * 40;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 100 100" width="120" height="120" style={{ flexShrink: 0 }} role="img" aria-label="Share by category">
        <circle cx="50" cy="50" r="40" fill="none" style={{ stroke: "var(--g-track)" }} strokeWidth="16" />
        {total > 0 && slices.map((x) => { const len = (Math.max(0, x.value) / total) * C; const el = <circle key={x.name} cx="50" cy="50" r="40" fill="none" stroke={x.color} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 50 50)" />; offset += len; return el; })}
      </svg>
      <div className="min-w-0 flex-1 text-[12px]">
        {slices.map((x) => (
          <div key={x.name} className="flex items-start gap-2 py-0.5">
            <i style={{ width: 10, height: 10, borderRadius: 2, background: x.color, flexShrink: 0, marginTop: 3 }} />
            <span className="min-w-0 flex-1">
              <span className="flex justify-between gap-2"><span className="truncate" title={x.name}>{x.name}</span><span className="tabular-nums">{total ? Math.round((x.value / total) * 100) : 0}%</span></span>
              <span className={`block ${s.muted} tabular-nums`} style={{ fontSize: 11 }}>{format(x.value)}</span>
            </span>
          </div>
        ))}
        {!slices.length && <p className={s.empty}>No data</p>}
      </div>
    </div>
  );
}

function niceStep(raw: number) {
  if (raw <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
export function compact(v: number) {
  const a = Math.abs(v);
  if (a >= 1e7) return `${(v / 1e7).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (a >= 1e5 && a < 1e6) return `${(v / 1e3).toFixed(0)}K`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
  return String(Math.round(v));
}
