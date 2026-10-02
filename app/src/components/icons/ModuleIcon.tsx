import { useId, type ReactNode } from "react";
import type { IconName } from "./iconRegistry";
import s from "./moduleIcon.module.css";

// Illustrated module icons (sidebar, page headers), drawn in the same style as the Files shelf icons: a glossy
// gradient tile with a small scene whose parts move on hover. Wrap a row in class "mi-host" to animate on row hover.
type Kind = "dashboard" | "home" | "calendar" | "tasks" | "notes" | "files" | "identity" | "health" | "fitness" | "habits" | "tracker"
  | "money" | "expenses" | "bank" | "family" | "trips" | "repos" | "vault" | "settings";

const BY_NAME: Partial<Record<IconName, Kind>> = {
  dashboard: "dashboard", home: "home", calendar: "calendar", tasks: "tasks", notes: "notes", files: "files", identity: "identity",
  health: "health", fitness: "fitness", habits: "habits", tracker: "tracker", clock: "tracker", money: "money", expenses: "expenses",
  bank: "bank", family: "family", trips: "trips", "used-repos": "repos", vault: "vault", settings: "settings",
};
export const hasModuleIcon = (name: IconName) => name in BY_NAME;

// [top colour, bottom colour] of each tile.
const TILE: Record<Kind, [string, string]> = {
  dashboard: ["#2dd4bf", "#00594f"], home: ["#a78bfa", "#6d28d9"], calendar: ["#fb923c", "#e11d48"], tasks: ["#60a5fa", "#1d4ed8"],
  notes: ["#fde047", "#f59e0b"], files: ["#67e8f9", "#0e7490"], identity: ["#50a8f0", "#0063b1"], health: ["#fb7185", "#e11d48"],
  fitness: ["#a3e635", "#3f6212"], habits: ["#f0abfc", "#a21caf"], tracker: ["#fcd34d", "#d97706"], money: ["#34d399", "#047857"],
  expenses: ["#fdba74", "#c2410c"], bank: ["#93c5fd", "#1e3a8a"], family: ["#f9a8d4", "#db2777"], trips: ["#7dd3fc", "#0284c7"],
  repos: ["#9ca3af", "#1f2937"], vault: ["#6366f1", "#1e1b4b"], settings: ["#94a3b8", "#334155"],
};

const c = (...names: string[]) => names.map((n) => s[n]).join(" ");

function Scene({ kind, d }: { kind: Kind; d: string }): ReactNode {
  switch (kind) {
    case "dashboard": return (<g><rect x="13" y="14" width="38" height="36" rx="5" fill="#fff" />
      <g fill="#14b8a6"><rect className={c("p", "bottom", "grow")} x="18" y="34" width="5" height="11" rx="1.5" /><rect className={c("p", "bottom", "grow", "d2")} x="26" y="28" width="5" height="17" rx="1.5" /><rect className={c("p", "bottom", "grow", "d3")} x="34" y="31" width="5" height="14" rx="1.5" /><rect className={c("p", "bottom", "grow", "d4")} x="42" y="23" width="5" height="22" rx="1.5" /></g>
      <path className={c("draw", "redraw")} pathLength={100} d="M18 26l8-5 8 3 9-6" fill="none" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></g>);
    case "home": return (<g>
      <circle className={c("p", "smoke")} cx="43" cy="14" r="2.6" fill="#fff" /><circle className={c("p", "smoke", "smoke2")} cx="45" cy="12" r="2" fill="#fff" />
      <rect x="39.5" y="15" width="5" height="9" rx="1" fill="#ede9fe" /><path d="M11 32 32 15l21 17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 30v18a2 2 0 0 0 2 2h26a2 2 0 0 0 2-2V30L32 18Z" fill="#fff" />
      <rect className={c("p", "window")} x="37" y="33" width="6.5" height="6.5" rx="1.2" fill="#fde68a" />
      <rect x="26" y="37" width="9" height="13" rx="1.5" fill="#ddd6fe" /><rect className={c("p", "left", "door")} x="26" y="37" width="9" height="13" rx="1.5" fill={d} /></g>);
    case "calendar": return (<g><rect x="14" y="17" width="36" height="33" rx="5" fill="#fff" /><text x="32" y="44" textAnchor="middle" fontSize="17" fontWeight="800" fill="#e11d48" fontFamily="system-ui, sans-serif">3</text>
      <g className={c("p", "top", "flip")}><rect x="14" y="17" width="36" height="33" rx="5" fill="#fff" /><rect x="14" y="17" width="36" height="9" rx="4" fill="#be123c" /><text x="32" y="44" textAnchor="middle" fontSize="17" fontWeight="800" fill="#e11d48" fontFamily="system-ui, sans-serif">2</text></g>
      <g className={c("p", "rings")} fill="#fff" stroke="#be123c" strokeWidth="1.5"><rect x="21" y="12" width="4" height="9" rx="2" /><rect x="39" y="12" width="4" height="9" rx="2" /></g></g>);
    case "tasks": return (<g><rect x="16" y="14" width="32" height="38" rx="4" fill="#fff" /><rect x="25" y="11" width="14" height="6" rx="2" fill="#bfdbfe" stroke={d} strokeWidth="1.5" />
      {[23, 31, 39].map((y, i) => (<g key={y}><rect x="20.5" y={y} width="6" height="6" rx="1.5" fill="none" stroke={d} strokeWidth="1.8" /><path d={`M30 ${y + 3}h13`} stroke="#c7d2fe" strokeWidth="2.4" strokeLinecap="round" />
        {i < 2 && <path className={c("draw", "redraw")} pathLength={100} d={`M21.5 ${y + 3.2}l1.8 1.8 3.4-3.6`} fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${i * 0.18}s` }} />}</g>))}</g>);
    case "notes": return (<g><rect x="15" y="13" width="30" height="38" rx="4" fill="#fff" /><path d="M20 22h20M20 28h20M20 34h12" stroke="#d6c38a" strokeWidth="2" strokeLinecap="round" />
      <path className={s.ink} d="M20 41c3-3 5 2 8 0s4-3 7 0" fill="none" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" />
      <g className={c("p", "pencil")}><path d="M37 44 50 31l3.5 3.5L40.5 47.5 36 48.5Z" fill="#334155" /><path d="M50 31l2-2a2.5 2.5 0 0 1 3.5 3.5l-2 2Z" fill="#f472b6" /></g></g>);
    case "files": return (<g><path d="M12 20a3 3 0 0 1 3-3h10l4 4h20a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" fill="#a5f3fc" />
      <rect className={c("p", "paper1")} x="19" y="20" width="18" height="22" rx="2" fill="#fff" transform="rotate(-4 28 31)" /><rect className={c("p", "paper2")} x="28" y="19" width="18" height="22" rx="2" fill="#f0fdff" stroke="#cffafe" />
      <path d="M12 29a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" fill="#fff" /><path d="M26 38h12" stroke={d} strokeWidth="2.4" strokeLinecap="round" opacity=".55" /></g>);
    case "identity": return (<g><g className={c("p", "lift")}><rect x="10" y="17" width="38" height="27" rx="4" fill="#fff" /><circle cx="21" cy="28" r="4.5" fill={d} opacity=".75" /><path d="M14.5 39c1.3-3.2 3.8-5 6.5-5s5.2 1.8 6.5 5" fill={d} opacity=".75" /><path d="M31 26h12M31 32h12M31 38h8" stroke="#bfdbfe" strokeWidth="2.4" strokeLinecap="round" /></g>
      <g className={c("p", "pop")}><path d="M45 32 54 35.5v6c0 5.4-3.6 9.7-9 11.5-5.4-1.8-9-6.1-9-11.5v-6Z" fill="#16a34a" stroke="#fff" strokeWidth="2" /><path className={c("draw", "redraw")} pathLength={100} d="m41 42 3 3 5.5-5.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></g></g>);
    case "health": return (<g className={c("p", "beat")}><path d="M32 50S13 39 13 26.5A9.5 9.5 0 0 1 32 21.8a9.5 9.5 0 0 1 19 4.7C51 39 32 50 32 50Z" fill="#fff" />
      <path className={c("draw", "redraw")} pathLength={100} d="M18 32h7l3-6 4.5 12 3-6H46" fill="none" stroke="#e11d48" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></g>);
    case "fitness": return (<g className={c("p", "pump")}><rect x="18" y="30" width="28" height="4.5" rx="2" fill="#fff" />
      {[12, 46].map((x) => <rect key={x} x={x} y="22" width="6" height="20" rx="2.5" fill="#fff" />)}{[18, 42].map((x) => <rect key={x} x={x} y="25" width="4.5" height="14" rx="2" fill="#d9f99d" />)}
      <path d="M24 46c4 2.5 12 2.5 16 0" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" /></g>);
    case "habits": return (<g><circle cx="30" cy="34" r="17" fill="#fff" /><circle cx="30" cy="34" r="12" fill={d} /><circle cx="30" cy="34" r="7.5" fill="#fff" /><circle cx="30" cy="34" r="3.2" fill={d} />
      <g className={c("p", "arrow")}><path d="M31 33 49 15" stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round" /><path d="m45 13 6 1-1 6-2-2.5-3-1.5Z" fill="#fde68a" /></g></g>);
    case "tracker": return (<g className={c("p", "ring")}><circle cx="20" cy="17" r="5" fill="#fff" /><circle cx="44" cy="17" r="5" fill="#fff" /><path d="M21 49l-3 4M43 49l3 4" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="34" r="16" fill="#fff" /><circle cx="32" cy="34" r="12.5" fill="none" stroke="#fde68a" strokeWidth="2" />
      <path d="M32 34v-8" stroke={d} strokeWidth="2.6" strokeLinecap="round" /><path className={c("p", "hand")} style={{ transformOrigin: "32px 34px", transformBox: "view-box" }} d="M32 34l6 4" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" /><circle cx="32" cy="34" r="2" fill="#334155" /></g>);
    case "money": return (<g><g className={c("p", "bill")}><rect x="12" y="17" width="28" height="17" rx="3" fill="#d1fae5" transform="rotate(-8 26 25)" /><circle cx="26" cy="25" r="4" fill="#059669" opacity=".6" transform="rotate(-8 26 25)" /></g>
      <g fill="#fbbf24" stroke="#b45309" strokeWidth="1.4"><ellipse cx="40" cy="47" rx="10" ry="3.5" /><path d="M30 47v-4c0 1.9 4.5 3.5 10 3.5s10-1.6 10-3.5v4" /><ellipse cx="40" cy="42" rx="10" ry="3.5" /><path d="M30 42v-4c0 1.9 4.5 3.5 10 3.5s10-1.6 10-3.5v4" /></g>
      <g className={c("p", "drop")} fill="#fde68a" stroke="#b45309" strokeWidth="1.4"><ellipse cx="40" cy="37" rx="10" ry="3.5" /><path d="M30 37v-4c0 1.9 4.5 3.5 10 3.5s10-1.6 10-3.5v4" /><ellipse cx="40" cy="33" rx="10" ry="3.5" /></g></g>);
    case "expenses": return (<g><g className={c("p", "card")}><rect x="18" y="15" width="27" height="17" rx="2.5" fill="#fde68a" /><rect x="18" y="19" width="27" height="3.5" fill="#b45309" opacity=".55" /></g>
      <rect x="12" y="24" width="40" height="26" rx="5" fill="#fff" /><path d="M12 31h40" stroke="#fed7aa" strokeWidth="2" /><rect x="38" y="33" width="14" height="10" rx="3" fill="#ffedd5" /><circle cx="44" cy="38" r="2" fill={d} /></g>);
    case "bank": return (<g><path d="M12 26.5 32 15l20 11.5Z" fill="#fff" /><g className={c("p", "bottom", "rise")} fill="#fff"><rect x="16.5" y="29" width="5" height="14" rx="1.2" /><rect x="29.5" y="29" width="5" height="14" rx="1.2" /><rect x="42.5" y="29" width="5" height="14" rx="1.2" /></g>
      <rect x="12" y="45" width="40" height="5" rx="1.5" fill="#fff" /><circle cx="32" cy="22" r="2.4" fill="#fbbf24" /><path className={c("p", "sparkle")} d="M50 14l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2Z" fill="#fde68a" opacity=".6" /></g>);
    case "family": return (<g><g className={c("p", "bottom", "leanL")}><circle cx="24" cy="25" r="7" fill="#fff" /><path d="M11 50c0-8 5.8-14 13-14s13 6 13 14Z" fill="#fff" /></g>
      <g className={c("p", "bottom", "leanR")}><circle cx="42" cy="30" r="5.5" fill="#fce7f3" /><path d="M32 50c0-6.5 4.5-11 10-11s10 4.5 10 11Z" fill="#fce7f3" /></g>
      <path className={c("p", "pop")} d="M34 18s-4-2.4-4-5.2a2.3 2.3 0 0 1 4-1.5 2.3 2.3 0 0 1 4 1.5c0 2.8-4 5.2-4 5.2Z" fill={d} stroke="#fff" strokeWidth="1.2" /></g>);
    case "trips": return (<g><g className={c("p", "globe")}><circle cx="27" cy="38" r="15" fill="#ecfeff" /><path d="M14 34c6 2 9-3 14-1s4 7 10 6M18 46c4-3 8-1 11-4" fill="none" stroke="#22c55e" strokeWidth="2.6" strokeLinecap="round" /></g>
      <path className={s.trail} d="M20 26C28 16 38 14 46 15" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path className={c("p", "fly")} d="M40 20 54 13c1-.5 2 .6 1.3 1.5L49 21l.6 7c0 .5-.6.8-1 .4l-4-4.3-4.6 2.3.2 3c0 .4-.5.6-.8.3L36 25l-2.8-1.2c-.6-.3-.6-1.1 0-1.4Z" fill="#fff" /></g>);
    case "repos": return (<g><path className={c("draw", "redraw")} pathLength={100} d="M23 18v28M23 38c0-8 18-6 18-17" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      {[[23, 16], [23, 48], [41, 19]].map(([x, y]) => <circle key={`${x}${y}`} className={c("p", "pop")} cx={x} cy={y} r="5" fill={d} stroke="#fff" strokeWidth="3" />)}</g>);
    case "vault": return (<g><rect x="13" y="14" width="38" height="34" rx="5" fill="#e0e7ff" /><rect x="17" y="18" width="30" height="26" rx="3" fill="#c7d2fe" />
      <rect x="17" y="48" width="6" height="4" rx="1" fill="#e0e7ff" /><rect x="41" y="48" width="6" height="4" rx="1" fill="#e0e7ff" />
      <g className={c("p", "dial")}><circle cx="30" cy="31" r="8" fill="#fff" stroke="#4338ca" strokeWidth="2.2" /><path d="M30 24v3M30 35v3M23 31h3M34 31h3" stroke="#4338ca" strokeWidth="1.6" strokeLinecap="round" /><circle cx="30" cy="31" r="2.2" fill="#4338ca" /></g>
      <rect className={c("p", "handle")} x="41" y="25" width="3" height="12" rx="1.5" fill="#4338ca" /></g>);
    case "settings": return (<g><g className={c("p", "spin")}><path d="M27 15l2.4.4.9 3.4 2.4 1 3-1.8 1.7 1.7-1.8 3 1 2.4 3.4.9.4 2.4-.4 2.4-3.4.9-1 2.4 1.8 3-1.7 1.7-3-1.8-2.4 1-.9 3.4L27 45l-2.4-.4-.9-3.4-2.4-1-3 1.8-1.7-1.7 1.8-3-1-2.4-3.4-.9-.4-2.4.4-2.4 3.4-.9 1-2.4-1.8-3 1.7-1.7 3 1.8 2.4-1 .9-3.4Z" fill="#fff" /><circle cx="27" cy="30" r="5" fill="#64748b" /></g>
      <g className={c("p", "spinBack")}><path d="M44 35l1.6.3.6 2.2 1.6.7 2-1.2 1.1 1.1-1.2 2 .7 1.6 2.2.6.3 1.6-.3 1.6-2.2.6-.7 1.6 1.2 2-1.1 1.1-2-1.2-1.6.7-.6 2.2L44 55l-1.6-.3-.6-2.2-1.6-.7-2 1.2-1.1-1.1 1.2-2-.7-1.6-2.2-.6-.3-1.6.3-1.6 2.2-.6.7-1.6-1.2-2 1.1-1.1 2 1.2 1.6-.7.6-2.2Z" fill="#e2e8f0" /><circle cx="44" cy="45" r="3.2" fill="#64748b" /></g></g>);
  }
}

export function ModuleIcon({ name, size = 40, className = "", label }: { name: IconName; size?: number; className?: string; label?: string }) {
  const kind = BY_NAME[name] ?? "dashboard";
  const [top, bottom] = TILE[kind];
  const id = useId().replace(/:/g, "");
  return (
    <span className={`${s.icon} ${className}`} style={{ "--glow": `${top}aa` } as React.CSSProperties}>
      <svg className={s.svg} width={size} height={size} viewBox="0 0 64 64" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <defs>
          <linearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient>
          <clipPath id={`k${id}`}><rect x="2" y="2" width="60" height="60" rx="15" /></clipPath>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#t${id})`} />
        <g clipPath={`url(#k${id})`}>
          <path d="M2 17C2 8.7 8.7 2 17 2h30c8.3 0 15 6.7 15 15v8c-9.5 4.8-19.5 7-30 7S11.5 29.8 2 25Z" fill="#fff" opacity=".16" />
          <path className={s.shine} d="M-30 64 4 -2h14L-16 64Z" fill="#fff" />
        </g>
        <Scene kind={kind} d={bottom} />
      </svg>
    </span>
  );
}
