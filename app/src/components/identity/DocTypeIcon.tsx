import { useId } from "react";
import s from "./identity.module.css";

// Document type icons in the same spirit as the Files shelf icons (Photos, Videos, Documents, ZIP): a glossy rounded
// tile with a two-tone gradient, a soft top shine and a simple white symbol. Like those, they come alive on hover:
// the tile lifts and tilts with a coloured glow and the symbol moves (the plane takes off, the car drives, the heart
// beats…). Hovering the whole row (`s.hoverHost`) animates its icon; `active` holds the lifted pose (opened document).
type Kind = "passport" | "visa" | "licence" | "biometric" | "tax" | "health" | "certificate" | "shield" | "id";
const KINDS: [RegExp, Kind][] = [
  [/passport/i, "passport"], [/visa|green\s*card|resident|\bead\b|i-?94|permit/i, "visa"], [/driv|licen[cs]e|\bdl\b/i, "licence"],
  [/aadhaa?r|biometric/i, "biometric"], [/\bpan\b|tax|ssn|social/i, "tax"], [/health|insurance|medical/i, "health"],
  [/birth|marriage|certificate|deed|will/i, "certificate"],
];
export const kindOf = (type: string): Kind => KINDS.find(([re]) => re.test(type))?.[1] ?? "id";

const GRADIENT: Record<Kind, [string, string]> = {
  passport: ["#1e3a8a", "#3b6fd8"], visa: ["#6d28d9", "#b06cf7"], licence: ["#ea580c", "#fbbf24"], biometric: ["#0f766e", "#2dd4bf"],
  tax: ["#0369a1", "#38bdf8"], health: ["#e11d48", "#fb7185"], certificate: ["#b45309", "#facc15"], shield: ["#0078d4", "#50a8f0"], id: ["#475569", "#94a3b8"],
};

function Glyph({ kind, dark }: { kind: Kind; dark: string }) {
  const w = { fill: "none", stroke: "#fff", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "passport": return (<g className={`${s.part} ${s.lift}`}><rect x="19" y="13" width="26" height="38" rx="3.5" fill="#fff" /><g className={`${s.part} ${s.spin}`}><circle cx="32" cy="29" r="6.5" fill="none" stroke={dark} strokeWidth="2.4" /><path d="M25.5 29h13M32 22.5c-2.6 4-2.6 9 0 13M32 22.5c2.6 4 2.6 9 0 13" fill="none" stroke={dark} strokeWidth="1.6" /></g><path d="M25 42.5h14" stroke={dark} strokeWidth="2.4" strokeLinecap="round" /></g>);
    case "visa": return <path className={`${s.part} ${s.fly}`} d="M13 35.5 51 21c2-.7 3.6 1.4 2.3 3L45 33l1.5 13.5c.1 1-1.2 1.6-1.9.8L36.6 38l-9.5 4.6.3 6.4c0 .8-1 1.2-1.6.6L19 43l-5.7-2.3c-1.3-.5-1.4-2.3-.3-3.1Z" fill="#fff" />;
    case "licence": return (<g className={`${s.part} ${s.drive}`}><path d="M14 40v-6.5c0-1.4.7-2.7 1.9-3.4l4.3-8.2c.8-1.5 2.3-2.4 4-2.4h15.6c1.7 0 3.2.9 4 2.4l4.3 8.2c1.2.7 1.9 2 1.9 3.4V40c0 1.4-1.1 2.5-2.5 2.5h-31C15.1 42.5 14 41.4 14 40Z" fill="#fff" /><path d="M21.5 29.5 25 23h14l3.5 6.5Z" fill={dark} opacity=".35" />{[22, 42].map((cx) => <g key={cx} className={`${s.part} ${s.wheel}`}><circle cx={cx} cy="43" r="4.2" fill={dark} stroke="#fff" strokeWidth="2" /><path d={`M${cx - 2.6} 43h5.2`} stroke="#fff" strokeWidth="1.4" strokeLinecap="round" /></g>)}</g>);
    case "biometric": return (<g className={`${s.part} ${s.pulse}`} {...w}><path d="M22 23.5a13 13 0 0 1 20 0" /><path d="M19.5 32a12.5 12.5 0 0 1 25 0v2.5" /><path d="M25 44.5c-.8-2.6-1-5.2-1-8V32a8 8 0 0 1 16 0v4" /><path d="M32 32v5c0 3.8 1.2 7.3 3.2 10" /><path d="M39.6 41.5c.4 2 1 3.9 1.9 5.6" /></g>);
    case "tax": return (<g><path className={`${s.part} ${s.roof}`} d="M14 26.5 32 16l18 10.5Z" fill="#fff" /><g className={`${s.part} ${s.rise}`}><rect x="18" y="29.5" width="4.5" height="13" rx="1.2" fill="#fff" /><rect x="29.75" y="29.5" width="4.5" height="13" rx="1.2" fill="#fff" /><rect x="41.5" y="29.5" width="4.5" height="13" rx="1.2" fill="#fff" /></g><rect x="14" y="45" width="36" height="4" rx="1.5" fill="#fff" /></g>);
    case "health": return (<g className={`${s.part} ${s.beat}`}><path d="M32 49S14 38.5 14 26.5A9 9 0 0 1 32 22a9 9 0 0 1 18 4.5C50 38.5 32 49 32 49Z" fill="#fff" /><path className={s.trace} pathLength={100} d="M19 32h7l3-5.5 4.5 11 3-5.5H45" fill="none" stroke={dark} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></g>);
    case "certificate": return (<g className={`${s.part} ${s.sway}`}><circle cx="32" cy="27" r="11" fill="#fff" /><circle cx="32" cy="27" r="6" fill="none" stroke={dark} strokeWidth="2.4" /><path d="M25.5 36 22 49l6-3 4 4.5V38M38.5 36 42 49l-6-3-4 4.5" fill="#fff" /></g>);
    case "shield": return (<g className={`${s.part} ${s.lift}`}><path d="M32 13 47 19v11c0 9.6-6.4 17.4-15 20-8.6-2.6-15-10.4-15-20V19Z" fill="#fff" /><path className={s.trace} pathLength={100} d="m25.5 31.5 4.5 4.5 9-9" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g>);
    default: return (<g className={`${s.part} ${s.lift}`}><rect x="12" y="18" width="40" height="28" rx="4" fill="#fff" /><g className={`${s.part} ${s.pop}`}><circle cx="23" cy="30" r="4.5" fill={dark} opacity=".8" /><path d="M16.5 41c1.3-3.2 3.8-5 6.5-5s5.2 1.8 6.5 5" fill={dark} opacity=".8" /></g><path d="M34 27h12M34 33h12M34 39h8" stroke={dark} strokeWidth="2.6" strokeLinecap="round" opacity=".75" /></g>);
  }
}

export function DocTypeIcon({ type, kind, size = 28, title, active = false }: { type?: string; kind?: Kind; size?: number; title?: string; active?: boolean }) {
  const k = kind ?? kindOf(type ?? "");
  const [from, to] = GRADIENT[k];
  const id = useId().replace(/:/g, "");
  return (
    <span className={`${s.appIcon} ${active ? s.active : ""}`} style={{ "--glow": `${to}99` } as React.CSSProperties}>
      <svg className={s.iconTile} width={size} height={size} viewBox="0 0 64 64" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={to} /><stop offset="1" stopColor={from} /></linearGradient>
          <clipPath id={`c${id}`}><rect x="2" y="2" width="60" height="60" rx="15" /></clipPath>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#g${id})`} />
        <g clipPath={`url(#c${id})`}>
          <path d="M2 17C2 8.7 8.7 2 17 2h30c8.3 0 15 6.7 15 15v8c-9.5 4.8-19.5 7-30 7S11.5 29.8 2 25Z" fill="#fff" opacity=".16" />
          <path className={s.shine} d="M-30 64 4 -2h14L-16 64Z" fill="#fff" opacity="0" />
        </g>
        <Glyph kind={k} dark={from} />
      </svg>
    </span>
  );
}
