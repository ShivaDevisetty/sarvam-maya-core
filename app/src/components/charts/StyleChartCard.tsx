"use client";

import { useId, useState } from "react";
import { Table2 } from "lucide-react";
import { CHART_STYLES, type ChartStyle } from "./chartStyles";

// One large chart card with a Style dropdown, shared by the Banking and Expenses overviews. Every style is
// hand-drawn inline SVG (no chart library), so all six stay visually consistent. With more than one currency
// the card shows one cell per currency side by side, sharing the one Style selector. Currencies never mix.

export type Slice = { name: string; value: number; color: string; tag?: string };
export type LineSeries = { name: string; color: string; values: number[]; dashed?: boolean; fill?: boolean };
export type Gauge = { label: string; pct: number; value: string; color: string };
export type ChartCell = {
  currency: string; // also the cell's key and heading; a non-money cell (Fitness) passes its own label here
  format?: (value: number) => string; // non-money values, e.g. minutes or kg; defaults to chartMoney
  slices: Slice[];
  centerLabel?: string;
  centerValue?: number; // defaults to the slice total
  trend?: { labels: string[]; series: LineSeries[]; note?: string; format?: (value: number) => string }; // format: when the line's unit differs from the slices'
  gauges?: Gauge[];
  sankey?: { left: Slice[]; right: Slice[]; note?: string };
};

export function chartMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString()}`;
  }
}

const fmt = (cell: ChartCell, value: number) => (cell.format ? cell.format(value) : chartMoney(value, cell.currency));

// Part-to-whole charts stay readable with at most 6 parts: the 5 largest plus "Other".
const MAX_SLICES = 6;
function limitSlices(slices: Slice[]): Slice[] {
  const sorted = slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length <= MAX_SLICES) return sorted;
  const rest = sorted.slice(MAX_SLICES - 1);
  return [...sorted.slice(0, MAX_SLICES - 1), { name: `Other (${rest.length})`, value: rest.reduce((sum, r) => sum + r.value, 0), color: "#94a3b8" }];
}

// What a screen reader hears instead of "chart": every part with its value and share.
const describe = (cell: ChartCell, slices: Slice[]) => {
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
  return slices.map((s) => `${s.name} ${fmt(cell, s.value)} (${Math.round((s.value / total) * 100)}%)`).join(", ");
};

const Empty = ({ text = "Nothing recorded yet" }: { text?: string }) => <p className="py-16 text-center text-sm text-gray-500">{text}</p>;

function Legend({ slices, cell, active, onActive }: { slices: Slice[]; cell: ChartCell; active?: string | null; onActive?: (name: string | null) => void }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
  return (
    <ul className="flex min-w-[180px] max-w-[300px] flex-1 flex-col gap-1 text-sm" onMouseLeave={() => onActive?.(null)}>
      {slices.map((s) => (
        <li key={s.name} tabIndex={onActive ? 0 : undefined} onMouseEnter={() => onActive?.(s.name)} onFocus={() => onActive?.(s.name)} onBlur={() => onActive?.(null)}
          className={`flex items-center gap-2.5 rounded-lg px-1.5 py-1 outline-none transition ${onActive ? "focus-visible:ring-2 focus-visible:ring-accent" : ""} ${active === s.name ? "bg-surface-muted" : ""} ${active && active !== s.name ? "opacity-50" : ""}`}>
          <span className="h-3 w-3 shrink-0 rounded" style={{ background: s.color }} />
          <span className="min-w-0 flex-1 truncate text-gray-500">{s.name}{s.tag && <span className="ml-1.5 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold">{s.tag}</span>}</span>
          <span className="whitespace-nowrap font-medium tabular-nums">{fmt(cell, s.value)} · {Math.round((s.value / total) * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}

function Doughnut({ cell }: { cell: ChartCell }) {
  const [active, setActive] = useState<string | null>(null);
  const slices = limitSlices(cell.slices);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (!total) return <Empty />;
  const size = 280, r = size / 2 - 16, c = size / 2, circumference = 2 * Math.PI * r;
  const shown = slices.find((s) => s.name === active);
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-8">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Breakdown: ${describe(cell, slices)}`} className="anim-fade max-w-full" onMouseLeave={() => setActive(null)}>
        {slices.map((s) => {
          const len = circumference * (s.value / total);
          const el = <circle key={s.name} cx={c} cy={c} r={r} fill="none" stroke={s.color} strokeWidth={active === s.name ? 30 : 22} opacity={active && active !== s.name ? 0.35 : 1} onMouseEnter={() => setActive(s.name)} style={{ transition: "stroke-width .15s, opacity .15s" }} strokeDasharray={`${len.toFixed(2)} ${(circumference - len).toFixed(2)}`} strokeDashoffset={-offset} transform={`rotate(-90 ${c} ${c})`}><title>{`${s.name}: ${fmt(cell, s.value)}`}</title></circle>;
          offset += len;
          return el;
        })}
        <text x={c} y={c - 1} textAnchor="middle" fontSize={17} fontWeight={600} fill="currentColor">{fmt(cell, shown ? shown.value : cell.centerValue ?? total)}</text>
        <text x={c} y={c + 17} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.6}>{shown ? `${shown.name} · ${Math.round((shown.value / total) * 100)}%` : cell.centerLabel ?? "total"}</text>
      </svg>
      <Legend slices={slices} cell={cell} active={active} onActive={setActive} />
    </div>
  );
}

function BarGraph({ cell }: { cell: ChartCell }) {
  const slices = cell.slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  if (!slices.length) return <Empty />;
  const max = slices[0].value;
  return (
    <div className="flex w-full flex-col gap-3.5" role="list" aria-label={`Ranking: ${describe(cell, slices)}`}>
      {slices.map((s, i) => (
        <div key={s.name} role="listitem">
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-gray-500">{s.name}{s.tag && <span className="ml-1.5 text-[10px] font-semibold">({s.tag})</span>}</span><span className="whitespace-nowrap font-medium tabular-nums">{fmt(cell, s.value)}</span></div>
          <div className="h-3.5 overflow-hidden rounded-full bg-surface-muted"><div className="anim-grow h-3.5 rounded-full" style={{ width: `${(s.value / max) * 100}%`, background: s.color, animationDelay: `${i * 60}ms` }} /></div>
        </div>
      ))}
    </div>
  );
}

function StackedBar({ cell }: { cell: ChartCell }) {
  const slices = limitSlices(cell.slices);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (!total) return <Empty />;
  return (
    <div className="w-full">
      <div className="flex h-16 overflow-hidden rounded-2xl shadow-sm" role="img" aria-label={`Share: ${describe(cell, slices)}`}>
        {slices.map((s, i) => {
          const pct = (s.value / total) * 100;
          return <div key={s.name} title={`${s.name}: ${fmt(cell, s.value)}`} className="anim-fade flex items-center justify-center text-sm font-semibold text-white" style={{ width: `${pct}%`, background: s.color, animationDelay: `${i * 70}ms` }}>{pct > 9 ? `${Math.round(pct)}%` : ""}</div>;
        })}
      </div>
      <div className="mt-5 flex justify-center"><Legend slices={slices} cell={cell} /></div>
    </div>
  );
}

function LineChart({ cell }: { cell: ChartCell }) {
  const gradientId = useId().replace(/:/g, "");
  const trend = cell.trend;
  if (!trend || trend.labels.length === 0) return <Empty text={cell.format ? "No history yet" : "No history for this currency yet"} />;
  const W = 560, H = 300, padL = 16, padR = 16, top = 16, bottom = 36;
  const all = trend.series.flatMap((s) => s.values);
  // Money charts start at zero; formatted (non-money) charts zoom to the data, so a 2 kg change is visible.
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const max = cell.format ? hi + span * 0.15 : Math.max(1, hi), min = cell.format ? lo - span * 0.15 : Math.min(0, lo);
  const x = (i: number) => (trend.labels.length === 1 ? W / 2 : padL + (i * (W - padL - padR)) / (trend.labels.length - 1));
  const y = (v: number) => top + (1 - (v - min) / (max - min || 1)) * (H - top - bottom);
  const path = (values: number[]) => values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const filled = trend.series.find((s) => s.fill);
  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-[720px]" role="img" aria-label={`Trend, ${trend.labels[0]} to ${trend.labels[trend.labels.length - 1]}: ${trend.series.map((s) => `${s.name} from ${(trend.format ?? ((v: number) => fmt(cell, v)))(s.values[0])} to ${(trend.format ?? ((v: number) => fmt(cell, v)))(s.values[s.values.length - 1])}`).join("; ")}`}>
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={filled?.color ?? "var(--accent)"} stopOpacity=".25" /><stop offset="1" stopColor={filled?.color ?? "var(--accent)"} stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((f) => <line key={f} x1={padL} x2={W - padR} y1={top + f * (H - top - bottom)} y2={top + f * (H - top - bottom)} stroke="currentColor" opacity={0.1} />)}
        {filled && trend.labels.length > 1 && <path className="anim-fade" d={`${path(filled.values)} L ${x(trend.labels.length - 1)} ${H - bottom} L ${x(0)} ${H - bottom} Z`} fill={`url(#${gradientId})`} />}
        {trend.series.map((s) => (
          <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2 : 3} strokeLinecap="round" strokeLinejoin="round"
            {...(s.dashed ? { strokeDasharray: "5 4", className: "anim-fade" } : { pathLength: 1, className: "anim-draw" })} />
        ))}
        {trend.series.filter((s) => !s.dashed).map((s) => s.values.map((v, i) => <circle key={`${s.name}${i}`} cx={x(i)} cy={y(v)} r={4} fill="white" stroke={s.color} strokeWidth={2.5}><title>{`${trend.labels[i]}: ${trend.format ? trend.format(v) : fmt(cell, v)}`}</title></circle>))}
        {trend.labels.map((label, i) => <text key={label + i} x={x(i)} y={H - 12} fontSize={11} textAnchor="middle" fill="currentColor" opacity={0.5}>{label}</text>)}
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-5 text-xs text-gray-500">
        {trend.series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: s.color, opacity: s.dashed ? 0.7 : 1 }} />{s.name}{s.dashed ? " (dashed)" : ""}</span>)}
      </div>
      {trend.note && <p className="mt-2 text-center text-xs text-gray-500">{trend.note}</p>}
    </div>
  );
}

function GaugeArc({ gauge }: { gauge: Gauge }) {
  const W = 176, H = W * 0.62, cx = W / 2, cy = H - 6, r = W / 2 - 14;
  const point = (f: number) => { const a = Math.PI + Math.PI * Math.min(Math.max(f, 0), 1); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const [sx, sy] = point(0), [ex, ey] = point(1), [px, py] = point(gauge.pct);
  const clamped = Math.min(Math.max(gauge.pct, 0), 1);
  return (
    <div className="text-center">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${gauge.label}: ${gauge.value}`} className="mx-auto max-w-full">
        <path d={`M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`} fill="none" stroke="currentColor" strokeOpacity={0.1} strokeWidth={12} strokeLinecap="round" />
        {clamped > 0.001 && <path d={`M ${sx} ${sy} A ${r} ${r} 0 0 1 ${px} ${py}`} fill="none" stroke={gauge.color} strokeWidth={12} strokeLinecap="round" pathLength={1} className="anim-draw" />}
      </svg>
      <p className="-mt-3 text-xl font-semibold tabular-nums tracking-tight">{gauge.value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{gauge.label}</p>
    </div>
  );
}

function Gauges({ cell }: { cell: ChartCell }) {
  if (!cell.gauges?.length) return <Empty />;
  return <div className="grid w-full grid-cols-2 gap-6 sm:grid-cols-3">{cell.gauges.map((g) => <GaugeArc key={g.label} gauge={g} />)}</div>;
}

// Left nodes flow to right nodes in proportion to their size. When the two sides differ (e.g. more owed than
// held), both are drawn against the larger total, so the smaller side is visibly shorter.
function Sankey({ cell }: { cell: ChartCell }) {
  const left = cell.sankey?.left.filter((s) => s.value > 0) ?? [];
  const right = cell.sankey?.right.filter((s) => s.value > 0) ?? [];
  const sumL = left.reduce((a, s) => a + s.value, 0), sumR = right.reduce((a, s) => a + s.value, 0);
  if (!sumL || !sumR) return <Empty />;
  const W = 580, H = 340, pad = 14, nodeW = 14, gap = 8, x1 = 150, x2 = W - 150;
  const scale = (H - pad * 2 - gap * Math.max(left.length, right.length)) / Math.max(sumL, sumR);
  const place = (nodes: Slice[]) => { let yy = pad; return nodes.map((s) => { const p = { s, y: yy, h: Math.max(2, s.value * scale) }; yy += p.h + gap; return p; }); };
  const L = place(left), R = place(right);
  const lOff = L.map((p) => p.y), rOff = R.map((p) => p.y);
  const covered = Math.min(sumL, sumR);
  const ribbons: React.ReactNode[] = [];
  L.forEach((lp, i) => R.forEach((rp, j) => {
    const flow = (lp.s.value / sumL) * (rp.s.value / sumR) * covered;
    const h = flow * scale;
    if (h < 0.6) return;
    const y0 = lOff[i], y1 = rOff[j];
    lOff[i] += h; rOff[j] += h;
    const c1 = x1 + nodeW + (x2 - x1 - nodeW) * 0.42, c2 = x1 + nodeW + (x2 - x1 - nodeW) * 0.58;
    ribbons.push(<path key={`${i}-${j}`} className="anim-fade" style={{ animationDelay: `${ribbons.length * 50}ms` }} opacity={0.3} fill={lp.s.color}
      d={`M ${x1 + nodeW} ${y0} C ${c1} ${y0}, ${c2} ${y1}, ${x2} ${y1} L ${x2} ${y1 + h} C ${c2} ${y1 + h}, ${c1} ${y0 + h}, ${x1 + nodeW} ${y0 + h} Z`} />);
  }));
  const label = (p: { s: Slice; y: number; h: number }, side: "l" | "r") => (
    <g key={side + p.s.name}>
      <rect x={side === "l" ? x1 : x2} y={p.y} width={nodeW} height={p.h} rx={4} fill={p.s.color} />
      <text x={side === "l" ? x1 - 8 : x2 + nodeW + 8} y={p.y + p.h / 2 - 2} fontSize={11} fontWeight={500} textAnchor={side === "l" ? "end" : "start"} fill="currentColor">{p.s.name}</text>
      <text x={side === "l" ? x1 - 8 : x2 + nodeW + 8} y={p.y + p.h / 2 + 11} fontSize={10} textAnchor={side === "l" ? "end" : "start"} fill="currentColor" opacity={0.55}>{fmt(cell, p.s.value)}</text>
    </g>
  );
  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-[720px]" role="img" aria-label={`Flow from ${left.map((s) => `${s.name} ${fmt(cell, s.value)}`).join(", ")} to ${right.map((s) => `${s.name} ${fmt(cell, s.value)}`).join(", ")}`}>{ribbons}{L.map((p) => label(p, "l"))}{R.map((p) => label(p, "r"))}</svg>
      {cell.sankey?.note && <p className="mt-2 text-center text-xs text-gray-500">{cell.sankey.note}</p>}
    </div>
  );
}

function DataTable({ cell, style }: { cell: ChartCell; style: ChartStyle }) {
  const th = "border-b border-surface-muted px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500";
  const td = "border-b border-surface-muted px-3 py-2 tabular-nums";
  if (style === "line" && cell.trend?.labels.length) {
    const t = cell.trend;
    const f = t.format ?? ((v: number) => fmt(cell, v));
    return <table className="w-full text-sm"><thead><tr><th className={th}>Period</th>{t.series.map((s) => <th key={s.name} className={th}>{s.name}</th>)}</tr></thead>
      <tbody>{t.labels.map((label, i) => <tr key={label + i}><td className={td}>{label}</td>{t.series.map((s) => <td key={s.name} className={td}>{f(s.values[i])}</td>)}</tr>)}</tbody></table>;
  }
  if (style === "gauge" && cell.gauges?.length) {
    return <table className="w-full text-sm"><thead><tr><th className={th}>Measure</th><th className={th}>Value</th><th className={th}>Level</th></tr></thead>
      <tbody>{cell.gauges.map((g) => <tr key={g.label}><td className={td}>{g.label}</td><td className={td}>{g.value}</td><td className={td}>{Math.round(g.pct * 100)}%</td></tr>)}</tbody></table>;
  }
  const rows = style === "sankey" && cell.sankey ? [...cell.sankey.left.map((s) => ({ ...s, tag: "Has" })), ...cell.sankey.right.map((s) => ({ ...s, tag: "Owed to / left" }))] : cell.slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const total = rows.reduce((sum, s) => sum + s.value, 0) || 1;
  if (!rows.length) return <Empty />;
  return <table className="w-full text-sm"><thead><tr><th className={th}>Item</th><th className={`${th} text-right`}>Amount</th>{style !== "sankey" && <th className={`${th} text-right`}>Share</th>}</tr></thead>
    <tbody>{rows.map((s) => <tr key={s.name + (s.tag ?? "")}><td className={td}><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: s.color }} />{s.name}{s.tag && <span className="ml-1.5 text-xs text-gray-500">{s.tag}</span>}</td><td className={`${td} text-right`}>{fmt(cell, s.value)}</td>{style !== "sankey" && <td className={`${td} text-right`}>{((s.value / total) * 100).toFixed(1)}%</td>}</tr>)}</tbody></table>;
}

const RENDERERS: Record<ChartStyle, (props: { cell: ChartCell }) => React.ReactNode> = {
  doughnut: Doughnut, bar: BarGraph, stacked: StackedBar, line: LineChart, gauge: Gauges, sankey: Sankey,
};

export function StyleChartCard({ title, cells, style, onStyleChange }: { title: string; cells: ChartCell[]; style: ChartStyle; onStyleChange: (style: ChartStyle) => void }) {
  const selectId = useId();
  const Chart = RENDERERS[style];
  const styleLabel = CHART_STYLES.find(([id]) => id === style)?.[1];
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
        <button type="button" aria-pressed={asTable} onClick={() => setAsTable((on) => !on)} title="Show the numbers as a table"
          className={`flex items-center gap-1.5 rounded-lg border border-surface-muted px-2.5 py-1.5 text-xs font-medium transition ${asTable ? "bg-accent text-on-accent" : "text-gray-500 hover:text-fg"}`}><Table2 size={14} />Table</button>
        <label htmlFor={selectId} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
          Style
          <select id={selectId} value={style} onChange={(e) => onStyleChange(e.target.value as ChartStyle)} className="min-w-[140px] rounded-lg border border-surface-muted bg-surface px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal outline-none focus:border-accent">
            {CHART_STYLES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        </div>
      </div>
      {cells.length === 0 ? <Empty /> : (
        <div className={`grid gap-8 ${cells.length > 1 ? "lg:grid-cols-2" : ""}`}>
          {cells.map((cell) => (
            <div key={cell.currency} className="min-w-0">
              {cells.length > 1 && <p className="mb-3 text-center text-[11px] font-semibold uppercase tracking-wide text-gray-500">{cell.currency} · {styleLabel}</p>}
              {asTable ? <div className="overflow-x-auto"><DataTable cell={cell} style={style} /></div> : <div key={style} className="anim-fade flex min-h-[300px] items-center justify-center"><Chart cell={cell} /></div>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
