"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { Modal } from "@/components/fitness/LogForms";
import { useDisplay } from "@/components/DisplayProvider";
import { formatAmount } from "@/lib/display";
import { percent } from "@/lib/displayState";
import { BIOMES, categoryOf, featured, landmarkOf, LANDMARKS, METRICS, progressLabel, progressOf, REALM, STATUSES, type LandmarkId } from "@/lib/journey";
import { REALM_PALETTES, type RealmAtmosphere, type RealmPalette } from "@/theme/realmPalette";
import type { Milestone } from "./JourneyView";

export type Atmosphere = RealmAtmosphere;
type Pt = [number, number];

// A smooth curve through every point (Catmull-Rom as cubic Béziers), for the river and the trails.
function smooth(points: Pt[]) {
  return points.map((p, i) => {
    if (i === 0) return `M ${p[0]} ${p[1]}`;
    const [p0, p1, p3] = [points[i - 2] ?? points[i - 1], points[i - 1], points[i + 1] ?? p];
    const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6], c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
    return `C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p[0]} ${p[1]}`;
  }).join(" ");
}

// The river and the trail both pass through the bridges, so each bridge sits where they cross.
const BRIDGES: Pt[] = [[548, 470], [748, 382]];
const RIVER: Pt[] = [[1000, 236], [920, 252], [880, 318], BRIDGES[1], [650, 382], BRIDGES[0], [420, 522], [300, 522], [180, 604]];
const TRAIL: Pt[] = [[120, 488], [270, 338], [400, 182], [470, 330], [505, 452], BRIDGES[0], [630, 292], BRIDGES[1], [770, 450], [835, 260], [858, 120]];
const BRANCHES: Pt[][] = [[[770, 450], [730, 505], [690, 566]], [[770, 450], [850, 500], [925, 572]]];
const PINES: [number, number, number][] = [
  [205, 300, 1], [225, 312, 0.8], [330, 240, 0.9], [345, 252, 1.1], [470, 205, 0.8], [492, 214, 1], [560, 360, 0.9], [585, 352, 1.1],
  [700, 300, 1], [720, 312, 0.85], [760, 250, 0.9], [940, 300, 1], [962, 310, 0.8], [40, 390, 1.1], [62, 402, 0.9], [440, 520, 0.9],
];
const ORCHARD: Pt[] = [[52, 470], [78, 488], [34, 500], [200, 500]];
const ICONS: Record<LandmarkId, IconName> = {
  meadows: "home", grove: "document", arena: "fitness", valley: "analytics", citadel: "trophy", villa: "home", motor: "trips", treasury: "investment", peaks: "star",
};
// How far above its anchor each landmark's pill floats, clear of the building. Pills are PILL_W wide, kept on the map.
const PILL_RISE: Record<LandmarkId, number> = { meadows: 70, grove: 92, arena: 62, valley: 128, citadel: 112, villa: 74, motor: 48, treasury: 46, peaks: 52 };
const PILL_W = 206, PILL_H = 58; // the pill itself, plus 8 each side so its drop shadow isn't clipped

// The Living Realm: an illustrated landscape with a landmark for each part of the journey and a pill above each one
// for its milestone and progress. Click a pill or a landmark for its story; Chronicles is the same journey as a list.
export function RealmMap({ milestones, atmosphere, onOpen, onOpenLandmark }: { milestones: Milestone[]; atmosphere: Atmosphere; onOpen: (m: Milestone) => void; onOpenLandmark: (l: LandmarkId) => void }) {
  const P = REALM_PALETTES[atmosphere];
  const night = atmosphere === "twilight";
  const display = useDisplay();
  const byLandmark = new Map<LandmarkId, Milestone[]>();
  for (const m of milestones) byLandmark.set(landmarkOf(m), [...(byLandmark.get(landmarkOf(m)) ?? []), m]);
  const open = (id: LandmarkId) => { const here = byLandmark.get(id) ?? []; if (here.length === 1) onOpen(here[0]); else onOpenLandmark(id); };
  const fmt = { percent, number: (n: number) => formatAmount(n, "", display, { decimals: Number.isInteger(n) ? 0 : 1 }) };

  return (
    <div className="overflow-x-auto rounded-3xl border border-line shadow-md">
      <svg viewBox={`0 0 ${REALM.width} ${REALM.height}`} className="block w-full min-w-[760px]" role="group" aria-label="The Living Realm: your journey as an illustrated landscape">
        <defs>
          <linearGradient id="realm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.skyTop} /><stop offset="1" stopColor={P.skyBottom} /></linearGradient>
          <linearGradient id="realm-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.hillFar} /><stop offset="1" stopColor={P.hillMid} /></linearGradient>
          <linearGradient id="realm-mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.hillMid} /><stop offset="1" stopColor={P.hillNear} /></linearGradient>
          <linearGradient id="realm-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.meadow} /><stop offset="1" stopColor={P.forest} /></linearGradient>
          <linearGradient id="realm-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={P.glass} /><stop offset="1" stopColor={P.glassShade} /></linearGradient>
          <radialGradient id="realm-glow"><stop offset="0" stopColor={P.lantern} stopOpacity="0.9" /><stop offset="1" stopColor={P.lantern} stopOpacity="0" /></radialGradient>
          <radialGradient id="realm-crest"><stop offset="0" stopColor={P.accent} stopOpacity="0.55" /><stop offset="1" stopColor={P.accent} stopOpacity="0" /></radialGradient>
          <filter id="realm-soft" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="2" dy="4" stdDeviation="3" floodColor={P.forest} floodOpacity="0.28" /></filter>
        </defs>

        <rect width={REALM.width} height={REALM.height} fill="url(#realm-sky)" />
        <Sky P={P} atmosphere={atmosphere} />
        <Mountains P={P} />
        {/* The far ridge, the highlands under the arena, the mid hills and the near meadows */}
        <path d="M0 236 C 150 186, 300 214, 420 196 S 640 158, 760 200 S 940 236, 1000 214 L 1000 600 L 0 600 Z" fill="url(#realm-far)" />
        <path d="M250 270 C 300 180, 360 150, 420 158 S 530 196, 575 270 Z" fill="url(#realm-far)" />
        <path d="M0 336 C 120 288, 260 306, 380 262 S 610 306, 740 286 S 900 306, 1000 296 L 1000 600 L 0 600 Z" fill="url(#realm-mid)" />
        <path d="M0 430 C 160 392, 330 430, 480 392 S 760 410, 860 392 S 960 400, 1000 396 L 1000 600 L 0 600 Z" fill="url(#realm-near)" />
        <path d="M545 330 C 580 250, 690 246, 715 330 Z" fill={P.forest} opacity="0.9" />

        <path d={smooth(RIVER)} fill="none" stroke={P.river} strokeWidth={30} strokeLinecap="round" />
        <path d={smooth(RIVER)} fill="none" stroke={P.riverLight} strokeWidth={6} strokeDasharray="14 26" strokeLinecap="round" opacity="0.8" className="realm-water" />
        {[smooth(TRAIL), ...BRANCHES.map(smooth)].map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke={P.trail} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
            <path d={d} fill="none" stroke={P.cobble} strokeWidth={5} strokeDasharray="2 9" strokeLinecap="round" />
          </g>
        ))}
        {BRIDGES.map(([x, y]) => <Bridge key={x} x={x} y={y} P={P} />)}

        {PINES.map(([x, y, s]) => <Pine key={`${x}-${y}`} x={x} y={y} s={s} P={P} />)}
        {ORCHARD.map(([x, y]) => <Blossom key={`${x}-${y}`} x={x} y={y} P={P} />)}

        <g filter="url(#realm-soft)">
          {LANDMARKS.map((l) => (
            <g key={l.id} className="cursor-pointer" onClick={() => open(l.id)} aria-hidden>
              <Landmark id={l.id} x={l.x} y={l.y} P={P} night={night} />
            </g>
          ))}
        </g>

        {night && [...TRAIL.filter((_, i) => i % 2 === 1), ...BRANCHES.map((b) => b[1])].map(([x, y]) => (
          <g key={`l-${x}-${y}`} aria-hidden>
            <line x1={x + 14} y1={y} x2={x + 14} y2={y - 16} stroke={P.timberShade} strokeWidth={2} />
            <circle cx={x + 14} cy={y - 18} r={16} fill="url(#realm-glow)" className="motion-safe:animate-pulse" />
            <circle cx={x + 14} cy={y - 18} r={3} fill={P.lantern} />
          </g>
        ))}
        <Birds P={P} />

        {LANDMARKS.map((l) => {
          const here = byLandmark.get(l.id) ?? [];
          const top = featured(here);
          const progress = top ? progressLabel(top, fmt) : null;
          return (
            <foreignObject key={`pill-${l.id}`} x={Math.min(Math.max(l.x - PILL_W / 2, 0), REALM.width - PILL_W)} y={l.y - PILL_RISE[l.id] - PILL_H + 8} width={PILL_W} height={PILL_H}>
              <div className="flex h-full items-end justify-center px-2 pb-2">
                <button type="button" onClick={() => open(l.id)} aria-label={top ? `${top.title}, ${top.year}${here.length > 1 ? `, and ${here.length - 1} more at ${l.name}` : ""}` : `${l.name}: nothing here yet`}
                  className={`flex max-w-full flex-col gap-0.5 rounded-2xl border border-line px-3 py-1 text-left text-[13px] leading-tight drop-shadow-md transition-transform hover:-translate-y-0.5 ${top ? "bg-surface text-fg" : "bg-surface/80 text-muted"}`}>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <AppIcon name={ICONS[l.id]} size={14} className="shrink-0" />
                    <span className="truncate font-semibold">{top ? top.title : l.name}</span>
                  </span>
                  {top && (
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px]">
                      <span className="tabular-nums text-muted">{top.year}</span>
                      {progress && <span className="rounded-full bg-tint-peach px-1.5 font-semibold tabular-nums text-fg">{progress}</span>}
                      {here.length > 1 && <span className="rounded-full bg-container px-1.5 font-semibold text-on-container">+{here.length - 1}</span>}
                    </span>
                  )}
                </button>
              </div>
            </foreignObject>
          );
        })}
      </svg>
    </div>
  );
}

function Sky({ P, atmosphere }: { P: RealmPalette; atmosphere: Atmosphere }) {
  if (atmosphere === "twilight") {
    return (
      <g aria-hidden>
        {[[60, 40], [140, 120], [230, 30], [320, 70], [450, 40], [540, 100], [610, 30], [700, 70], [960, 40], [400, 120], [80, 150]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={P.sun} />)}
        <circle cx={150} cy={70} r={26} fill={P.sun} />
        <circle cx={161} cy={62} r={24} fill={P.skyTop} />
      </g>
    );
  }
  const cloud = (x: number, y: number, s: number) => (
    <g key={x} fill={P.cloud} opacity="0.92" transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={34} ry={13} /><ellipse cx={-18} cy={-8} rx={18} ry={13} /><ellipse cx={12} cy={-12} rx={20} ry={15} />
    </g>
  );
  const [sx, sy] = atmosphere === "dawn" ? [110, 200] : [160, 78];
  return (
    <g aria-hidden>
      <circle cx={sx} cy={sy} r={60} fill={P.sun} opacity="0.35" />
      <circle cx={sx} cy={sy} r={34} fill={P.sun} />
      {cloud(330, 70, 1)}{cloud(560, 48, 0.8)}{cloud(720, 92, 1.1)}
    </g>
  );
}

function Mountains({ P }: { P: RealmPalette }) {
  return (
    <g aria-hidden>
      <path d="M640 250 L 735 150 L 790 205 Z" fill={P.peakShade} />
      <path d="M690 270 L 790 150 L 830 112 L 845 100 L 878 100 L 900 120 L 962 168 L 1000 190 L 1000 300 Z" fill={P.peak} />
      <path d="M878 100 L 900 120 L 962 168 L 1000 190 L 1000 300 L 900 280 Z" fill={P.peakShade} />
      <path d="M830 112 L 845 100 L 878 100 L 900 120 L 886 130 L 870 119 L 856 132 L 841 121 Z" fill={P.snow} />
      <path d="M735 150 L 750 165 L 742 172 L 732 162 L 722 168 Z" fill={P.snow} />
    </g>
  );
}

function Pine({ x, y, s, P }: { x: number; y: number; s: number; P: RealmPalette }) {
  return (
    <g aria-hidden transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-2} y={0} width={4} height={8} fill={P.trunk} />
      <path d="M0 -30 L 12 -8 L -12 -8 Z M0 -22 L 14 2 L -14 2 Z" fill={P.pine} />
      <path d="M0 -30 L 12 -8 L 0 -8 Z M0 -22 L 14 2 L 0 2 Z" fill={P.pineShade} />
    </g>
  );
}

function Blossom({ x, y, P }: { x: number; y: number; P: RealmPalette }) {
  return (
    <g aria-hidden>
      <rect x={x - 2} y={y} width={4} height={10} fill={P.trunk} />
      <circle cx={x} cy={y - 6} r={11} fill={P.leaf} />
      {[[-5, -9], [4, -11], [6, -3], [-6, -2], [0, -4]].map(([dx, dy]) => <circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r={2} fill={P.blossom} />)}
    </g>
  );
}

function Bridge({ x, y, P }: { x: number; y: number; P: RealmPalette }) {
  return (
    <g aria-hidden>
      <path d={`M ${x - 34} ${y + 10} Q ${x} ${y - 22} ${x + 34} ${y + 10} L ${x + 34} ${y + 20} L ${x + 18} ${y + 20} Q ${x} ${y - 2} ${x - 18} ${y + 20} L ${x - 34} ${y + 20} Z`} fill={P.stone} stroke={P.stoneShade} strokeWidth={2} />
      <path d={`M ${x - 34} ${y + 2} Q ${x} ${y - 30} ${x + 34} ${y + 2}`} fill="none" stroke={P.timberShade} strokeWidth={2} />
      {[-24, -12, 0, 12, 24].map((dx) => <line key={dx} x1={x + dx} y1={y - 6 + (dx * dx) / 80} x2={x + dx} y2={y - 14 + (dx * dx) / 80} stroke={P.timberShade} strokeWidth={2} />)}
    </g>
  );
}

function Birds({ P }: { P: RealmPalette }) {
  return (
    <g aria-hidden className="realm-birds">
      {[[300, 120], [322, 110], [340, 126]].map(([x, y]) => <path key={x} d={`M ${x - 7} ${y} Q ${x - 3} ${y - 5} ${x} ${y} Q ${x + 3} ${y - 5} ${x + 7} ${y}`} fill="none" stroke={P.bird} strokeWidth={2} strokeLinecap="round" />)}
    </g>
  );
}

// One landmark in flat 2.5D: a lit front, a shaded side and a roof, with lit windows at twilight.
function Landmark({ id, x, y, P, night }: { id: LandmarkId; x: number; y: number; P: RealmPalette; night: boolean }) {
  const win = night ? P.window : P.glassShade;
  switch (id) {
    case "meadows": return (
      <g>
        <rect x={x - 28} y={y - 10} width={36} height={30} fill={P.timber} />
        <path d={`M ${x + 8} ${y - 10} L ${x + 22} ${y - 18} L ${x + 22} ${y + 12} L ${x + 8} ${y + 20} Z`} fill={P.timberShade} />
        <path d={`M ${x - 32} ${y - 10} L ${x - 10} ${y - 34} L ${x + 12} ${y - 10} Z`} fill={P.roof} />
        <path d={`M ${x - 10} ${y - 34} L ${x + 4} ${y - 42} L ${x + 26} ${y - 18} L ${x + 12} ${y - 10} Z`} fill={P.roofShade} />
        <rect x={x - 2} y={y - 46} width={7} height={14} fill={P.stoneShade} />
        {[0, 1.6, 3.2].map((d) => <circle key={d} cx={x + 2} cy={y - 50} r={5} fill={P.smoke} opacity="0.6" className="realm-smoke" style={{ animationDelay: `${d}s` }} />)}
        <rect x={x - 20} y={y + 2} width={9} height={18} fill={P.timberShade} />
        <rect x={x - 6} y={y - 2} width={10} height={9} fill={win} />
        {/* The windmill */}
        <path d={`M ${x + 52} ${y + 22} L ${x + 56} ${y - 26} L ${x + 64} ${y - 26} L ${x + 68} ${y + 22} Z`} fill={P.stone} />
        <g className="realm-spin">
          {[0, 90, 180, 270].map((a) => <rect key={a} x={x + 58} y={y - 52} width={4} height={24} fill={P.cream} transform={`rotate(${a} ${x + 60} ${y - 28})`} />)}
        </g>
        <circle cx={x + 60} cy={y - 28} r={3} fill={P.timberShade} />
      </g>
    );
    case "grove": return (
      <g>
        <rect x={x - 48} y={y - 8} width={74} height={34} fill={P.stone} />
        <path d={`M ${x + 26} ${y - 8} L ${x + 40} ${y - 16} L ${x + 40} ${y + 18} L ${x + 26} ${y + 26} Z`} fill={P.stoneShade} />
        <rect x={x - 52} y={y - 13} width={82} height={6} fill={P.stoneShade} />
        {[-40, -24, -8, 8].map((dx) => <path key={dx} d={`M ${x + dx} ${y + 26} L ${x + dx} ${y + 10} Q ${x + dx + 5} ${y + 3} ${x + dx + 10} ${y + 10} L ${x + dx + 10} ${y + 26} Z`} fill={night ? P.window : P.stoneShade} />)}
        <rect x={x - 6} y={y - 58} width={22} height={48} fill={P.stone} />
        <path d={`M ${x + 16} ${y - 58} L ${x + 22} ${y - 62} L ${x + 22} ${y - 14} L ${x + 16} ${y - 10} Z`} fill={P.stoneShade} />
        <path d={`M ${x - 8} ${y - 58} Q ${x + 5} ${y - 84} ${x + 18} ${y - 58} Z`} fill={P.copper} />
        <line x1={x + 5} y1={y - 80} x2={x + 5} y2={y - 90} stroke={P.copper} strokeWidth={2} />
        <circle cx={x + 5} cy={y - 42} r={7} fill={P.cream} stroke={P.brass} strokeWidth={1.5} />
        <path d={`M ${x + 5} ${y - 42} L ${x + 5} ${y - 47} M ${x + 5} ${y - 42} L ${x + 9} ${y - 41}`} stroke={P.teal} strokeWidth={1.5} strokeLinecap="round" />
      </g>
    );
    case "arena": return (
      <g>
        <ellipse cx={x + 14} cy={y + 18} rx={62} ry={18} fill={P.meadow} stroke={P.fence} strokeWidth={3} />
        <ellipse cx={x + 14} cy={y + 14} rx={62} ry={18} fill="none" stroke={P.fence} strokeWidth={2} opacity="0.8" />
        {[-34, 0, 34].map((dx, i) => (
          <g key={dx}>
            <line x1={x + dx + 6} y1={y + 18} x2={x + dx + 6} y2={y + 4} stroke={P.cream} strokeWidth={2} />
            <line x1={x + dx + 22} y1={y + 18} x2={x + dx + 22} y2={y + 4} stroke={P.cream} strokeWidth={2} />
            <rect x={x + dx + 5} y={y + 7 - (i % 2) * 3} width={18} height={3} fill={i % 2 ? P.accent : P.cream} />
          </g>
        ))}
        {/* The stable and a horse in the paddock */}
        <rect x={x - 66} y={y - 14} width={34} height={24} fill={P.roof} />
        <path d={`M ${x - 70} ${y - 14} L ${x - 49} ${y - 32} L ${x - 28} ${y - 14} Z`} fill={P.timberShade} />
        <rect x={x - 54} y={y - 4} width={10} height={14} fill={night ? P.window : P.timberShade} />
        <g fill={P.timberShade}>
          <ellipse cx={x + 22} cy={y + 2} rx={11} ry={5} />
          <path d={`M ${x + 30} ${y} L ${x + 36} ${y - 9} L ${x + 41} ${y - 8} L ${x + 34} ${y + 2} Z`} />
          {[14, 18, 27, 31].map((dx) => <rect key={dx} x={x + dx} y={y + 5} width={2} height={8} />)}
        </g>
      </g>
    );
    case "valley": return (
      <g>
        <path d={`M ${x - 22} ${y + 24} L ${x - 22} ${y - 80} Q ${x + 4} ${y - 110} ${x + 24} ${y - 72} L ${x + 24} ${y + 24} Z`} fill="url(#realm-glass)" />
        <path d={`M ${x + 24} ${y - 72} L ${x + 34} ${y - 66} L ${x + 34} ${y + 18} L ${x + 24} ${y + 24} Z`} fill={P.glassShade} />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={x - 22} y1={y - 66 + i * 10} x2={x + 24} y2={y - 66 + i * 10} stroke={night ? P.window : P.glassShade} strokeWidth={night ? 3 : 1.5} />)}
        <line x1={x} y1={y - 96} x2={x} y2={y - 112} stroke={P.stoneShade} strokeWidth={2} />
        <g fill={P.cloud}><ellipse cx={x + 6} cy={y - 114} rx={9} ry={5} /><ellipse cx={x} cy={y - 117} rx={6} ry={5} /></g>
        {/* The startup garage */}
        <rect x={x + 40} y={y + 2} width={36} height={22} fill={P.stone} />
        <path d={`M ${x + 38} ${y + 2} L ${x + 58} ${y - 10} L ${x + 78} ${y + 2} Z`} fill={P.timberShade} />
        {[0, 1, 2, 3].map((i) => <line key={i} x1={x + 46} y1={y + 9 + i * 4} x2={x + 70} y2={y + 9 + i * 4} stroke={night ? P.window : P.stoneShade} strokeWidth={2} />)}
      </g>
    );
    case "citadel": return (
      <g>
        <path d={`M ${x - 78} ${y + 44} L ${x - 56} ${y} L ${x + 56} ${y} L ${x + 78} ${y + 44} Z`} fill={P.teal} />
        <ellipse cx={x} cy={y} rx={56} ry={8} fill={P.hillNear} />
        <rect x={x - 42} y={y - 34} width={84} height={34} fill={P.stone} />
        {[-42, -26, -10, 6, 22, 34].map((dx) => <rect key={dx} x={x + dx} y={y - 40} width={8} height={7} fill={P.stone} />)}
        <rect x={x - 54} y={y - 52} width={16} height={52} fill={P.stoneShade} />
        <rect x={x + 38} y={y - 52} width={16} height={52} fill={P.stoneShade} />
        <path d={`M ${x - 56} ${y - 52} L ${x - 46} ${y - 64} L ${x - 36} ${y - 52} Z M ${x + 36} ${y - 52} L ${x + 46} ${y - 64} L ${x + 56} ${y - 52} Z`} fill={P.teal} />
        <rect x={x - 8} y={y - 18} width={16} height={18} rx={8} fill={night ? P.window : P.teal} />
        <circle cx={x} cy={y - 62} r={40} fill="url(#realm-crest)" />
        <image href="/brand/sarvix-stag.webp" x={x - 24} y={y - 88} width={48} height={48} />
      </g>
    );
    case "villa": return (
      <g>
        <rect x={x - 52} y={y - 4} width={84} height={30} fill={P.cream} />
        <path d={`M ${x + 32} ${y - 4} L ${x + 46} ${y - 12} L ${x + 46} ${y + 18} L ${x + 32} ${y + 26} Z`} fill={P.stoneShade} />
        <rect x={x - 38} y={y - 26} width={72} height={22} fill={P.stone} />
        <path d={`M ${x - 38} ${y - 26} L ${x - 26} ${y - 36} L ${x + 46} ${y - 36} L ${x + 34} ${y - 26} Z`} fill={P.stoneShade} />
        {[-28, -6, 16].map((dx) => <path key={dx} d={`M ${x + dx} ${y - 35} L ${x + dx + 16} ${y - 35} L ${x + dx + 12} ${y - 28} L ${x + dx - 4} ${y - 28} Z`} fill={P.solar} />)}
        <rect x={x - 46} y={y + 2} width={34} height={16} fill={win} />
        <rect x={x - 6} y={y + 2} width={32} height={16} fill={win} />
        <rect x={x - 32} y={y - 21} width={56} height={11} fill={win} />
        <path d={`M ${x + 34} ${y + 30} L ${x + 76} ${y + 30} L ${x + 66} ${y + 42} L ${x + 24} ${y + 42} Z`} fill={P.pool} />
        {/* The blueprint badge */}
        <g transform={`translate(${x - 74} ${y - 40}) rotate(-8)`}>
          <rect width={20} height={16} rx={2} fill={P.solar} />
          <path d="M3 4 H17 M3 8 H12 M3 12 H15 M10 2 V14" stroke={P.cream} strokeWidth={1} />
        </g>
      </g>
    );
    case "motor": return (
      <g>
        <path d={`M ${x - 50} ${y + 20} L ${x - 50} ${y - 2} Q ${x} ${y - 38} ${x + 50} ${y - 2} L ${x + 50} ${y + 20} Z`} fill="url(#realm-glass)" stroke={P.stone} strokeWidth={4} />
        <path d={`M ${x - 32} ${y + 14} Q ${x - 26} ${y + 2} ${x - 8} ${y} L ${x + 10} ${y - 4} Q ${x + 24} ${y - 3} ${x + 34} ${y + 8} L ${x + 34} ${y + 14} Z`} fill={P.car} />
        <path d={`M ${x - 4} ${y} L ${x + 10} ${y - 3} Q ${x + 18} ${y - 2} ${x + 24} ${y + 3} Z`} fill={night ? P.window : P.glassShade} />
        <circle cx={x - 18} cy={y + 15} r={5} fill={P.teal} /><circle cx={x + 22} cy={y + 15} r={5} fill={P.teal} />
      </g>
    );
    case "treasury": return (
      <g>
        <rect x={x - 34} y={y - 18} width={58} height={40} fill={P.stoneShade} />
        <path d={`M ${x + 24} ${y - 18} L ${x + 36} ${y - 26} L ${x + 36} ${y + 14} L ${x + 24} ${y + 22} Z`} fill={P.stone} />
        <path d={`M ${x - 40} ${y - 18} L ${x - 5} ${y - 38} L ${x + 30} ${y - 18} Z`} fill={P.stone} />
        <circle cx={x - 5} cy={y + 2} r={12} fill={P.brass} />
        {[0, 60, 120].map((a) => <line key={a} x1={x - 15} y1={y + 2} x2={x + 5} y2={y + 2} stroke={P.goldShade} strokeWidth={2} transform={`rotate(${a} ${x - 5} ${y + 2})`} />)}
        {/* The 24K bullion */}
        {[[30, 14], [42, 14], [54, 14], [36, 6], [48, 6], [42, -2]].map(([dx, dy]) => (
          <path key={`${dx}${dy}`} d={`M ${x + dx} ${y + dy + 8} L ${x + dx + 2} ${y + dy} L ${x + dx + 10} ${y + dy} L ${x + dx + 12} ${y + dy + 8} Z`} fill={P.gold} stroke={P.goldShade} strokeWidth={1} />
        ))}
      </g>
    );
    case "peaks": return (
      <g>
        <rect x={x - 10} y={y - 12} width={22} height={18} fill={P.stone} />
        <path d={`M ${x + 12} ${y - 12} L ${x + 18} ${y - 16} L ${x + 18} ${y + 2} L ${x + 12} ${y + 6} Z`} fill={P.stoneShade} />
        <path d={`M ${x - 12} ${y - 12} Q ${x + 1} ${y - 34} ${x + 14} ${y - 12} Z`} fill={P.brass} />
        <rect x={x + 2} y={y - 34} width={18} height={6} rx={3} fill={P.goldShade} transform={`rotate(-30 ${x + 2} ${y - 30})`} />
        <rect x={x - 3} y={y - 4} width={6} height={10} fill={night ? P.window : P.stoneShade} />
      </g>
    );
  }
}

const statusLabel = (value: string) => STATUSES.find((s) => s.value === value)?.label ?? value;

// One landmark's milestone: its story, every metric it keeps, a slider for a goal's progress, and editing (which is
// also where a certificate, blueprint or photo goes, to the account's own Google Drive).
export function LandmarkSheet({ m, onEdit, onSaved, onClose }: { m: Milestone; onEdit: () => void; onSaved: (text: string) => void; onClose: () => void }) {
  const display = useDisplay();
  const progress = progressOf(m);
  const keys = m.subCategory ? METRICS[m.subCategory]?.progress : undefined;
  const [value, setValue] = useState(progress?.current ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unit = m.subCategory ? METRICS[m.subCategory]?.unit : undefined;
  const num = (v: number) => formatAmount(v, "", display, { decimals: Number.isInteger(v) ? 0 : 1 });
  const fmt = (v: number) => num(v) + (unit ? ` ${unit}` : "");
  const fields = (m.subCategory ? METRICS[m.subCategory]?.fields ?? [] : []).filter((f) => m.metrics?.[f.key] !== undefined);

  async function save() {
    if (!keys) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/profile/journey/${m.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ metrics: { ...(m.metrics ?? {}), [keys[0]]: value } }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError((await res?.json().catch(() => null))?.error ?? "Couldn't save. Try again."); return; }
    onSaved(`${m.title}: progress saved.`);
  }

  const sub = categoryOf(m.category)?.subs.find((s) => s.value === m.subCategory)?.label;
  return (
    <Modal title={m.title} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-container px-2.5 py-0.5 font-semibold text-on-container">{sub ?? categoryOf(m.category)?.label}</span>
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5">{statusLabel(m.status)}</span>
        <span className="ml-auto font-semibold tabular-nums text-muted">{m.year}</span>
      </div>
      {(m.institutionOrOrg || m.location) && <p className="text-sm text-muted">{[m.institutionOrOrg, m.location].filter(Boolean).join(" · ")}</p>}
      {m.description && <p className="whitespace-pre-line text-sm">{m.description}</p>}
      {fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-muted p-3 text-sm">
          {fields.map((f) => {
            const v = m.metrics![f.key];
            return <div key={f.key}><dt className="text-xs text-muted">{f.label}</dt><dd className="font-semibold tabular-nums">{typeof v === "number" ? num(v) : v}{f.unit ? ` ${f.unit}` : ""}</dd></div>;
          })}
        </dl>
      )}
      {progress && keys && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
          <div className="flex justify-between text-sm"><span>{fmt(value)} of {fmt(progress.target)}</span><span className="font-semibold">{percent(Math.min(1, value / progress.target))}</span></div>
          <input type="range" min={0} max={progress.target} step={progress.target > 100 ? 1 : 0.5} value={value} onChange={(e) => setValue(Number(e.target.value))} aria-label={`Progress towards ${m.title}`} className="w-full accent-accent" />
          <button type="button" onClick={save} disabled={busy || value === progress.current} className="self-end rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent disabled:opacity-50">{busy ? "Saving…" : "Save progress"}</button>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      )}
      {m.skillsOrTags.length > 0 && <div className="flex flex-wrap gap-1.5">{m.skillsOrTags.map((t) => <span key={t} className="rounded-full bg-surface-muted px-2 py-0.5 text-xs">{t}</span>)}</div>}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {m.driveFileId && <a href={`/api/files/${m.driveFileId}?inline=1`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 font-medium text-accent hover:underline"><AppIcon name="document" size={16} />{m.driveFileName ?? "Attached file"}</a>}
        <button type="button" onClick={onEdit} className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 font-medium hover:bg-surface-muted"><AppIcon name="edit" size={16} />Edit or attach proof</button>
      </div>
    </Modal>
  );
}

// A landmark that holds several milestones (or none yet): each one a step to its details.
export function LandmarkListSheet({ landmark, milestones, onOpen, onClose }: { landmark: LandmarkId; milestones: Milestone[]; onOpen: (m: Milestone) => void; onClose: () => void }) {
  const l = LANDMARKS.find((x) => x.id === landmark)!;
  const here = milestones.filter((m) => landmarkOf(m) === landmark);
  return (
    <Modal title={l.name} onClose={onClose}>
      <p className="brand-tagline text-base text-muted">{BIOMES.find((b) => b.id === l.biome)!.blurb}</p>
      {here.length === 0 && <p className="text-sm text-muted">Nothing here yet. Add a milestone and it appears at its landmark on the map.</p>}
      <ul className="flex flex-col gap-1">
        {here.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => onOpen(m)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-muted">
              <span className="font-medium">{m.title}</span><span className="tabular-nums text-sm text-muted">{m.year}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
