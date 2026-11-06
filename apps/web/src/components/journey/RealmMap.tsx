"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { Modal } from "@/components/fitness/LogForms";
import { useDisplay } from "@/components/DisplayProvider";
import { formatAmount } from "@/lib/display";
import { percent } from "@/lib/displayState";
import { BIOMES, biomeOf, categoryOf, markerPosition, METRICS, progressOf, REALM, STATUSES, type BiomeId } from "@/lib/journey";
import type { Milestone } from "./JourneyView";

export type Atmosphere = "dawn" | "day" | "twilight";

// Colours come only from the scheme's tokens (DESIGN.md, My Journey), so the map follows every accent and dark mode.
const SKY: Record<Atmosphere, string> = { dawn: "fill-tint-peach", day: "fill-tint-yellow", twilight: "fill-on-container dark:fill-container" };
const GROUND: Record<BiomeId, string> = {
  meadows: "fill-tint-mint", grove: "fill-tint-lilac", arena: "fill-tint-pink", valley: "fill-surface-muted",
  citadel: "fill-surface", estate: "fill-tint-peach", peaks: "fill-surface-strong",
};
// Lanterns along the path at twilight (they stay lit, without the glow pulse, under reduced motion). Night stays
// dark in both modes: on-container in light mode, container in dark mode, with the light one of the pair for what's on it.
const LANTERNS = [[190, 400], [330, 230], [450, 300], [560, 360], [700, 360], [820, 290], [740, 180], [160, 530], [600, 520], [900, 520]];

// The Living Realm: every milestone as a marker in its area of one map. Click (or Enter on) a marker for its details,
// an area's name for everything in it. Chronicles is the same journey as a list.
export function RealmMap({ milestones, atmosphere, onOpen, onOpenBiome }: { milestones: Milestone[]; atmosphere: Atmosphere; onOpen: (m: Milestone) => void; onOpenBiome: (b: BiomeId) => void }) {
  const night = atmosphere === "twilight";
  const label = night ? "fill-container dark:fill-on-container" : "fill-fg";
  const counts: Partial<Record<BiomeId, number>> = {};
  const markers = milestones.map((m) => {
    const biome = biomeOf(m);
    const n = counts[biome] ?? 0;
    counts[biome] = n + 1;
    return { m, biome, ...markerPosition(m, biome, n) };
  });
  const path = BIOMES.map((b, i) => `${i ? "L" : "M"} ${b.x} ${b.y}`).join(" ");
  const press = (fn: () => void) => ({ onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } } });

  return (
    <div className="overflow-x-auto rounded-3xl border border-line">
      <svg viewBox={`0 0 ${REALM.width} ${REALM.height}`} className="block w-full min-w-[720px]" role="group" aria-label="The Living Realm: your journey as a map">
        <rect width={REALM.width} height={REALM.height} className={`${SKY[atmosphere]} transition-colors duration-500`} />
        {night && [[80, 60], [220, 40], [520, 70], [690, 40], [960, 60], [330, 90]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r={2} className="fill-container dark:fill-on-container" />)}

        <path d={path} fill="none" className={night ? "stroke-container dark:stroke-on-container" : "stroke-on-container"} strokeWidth={4} strokeDasharray="10 10" strokeLinecap="round" opacity={0.55} />
        {BIOMES.map((b) => (
          // The Estate turns yellow at dawn, so it never matches the peach sky.
          <ellipse key={b.id} cx={b.x} cy={b.y + 30} rx={120} ry={70} className={`${b.id === "estate" && atmosphere === "dawn" ? "fill-tint-yellow" : GROUND[b.id]} stroke-line`} strokeWidth={2} />
        ))}

        <Landmarks />

        {night && LANTERNS.map(([x, y]) => (
          <g key={`${x}-${y}`} aria-hidden>
            <circle cx={x} cy={y} r={14} className="fill-tint-yellow opacity-25 motion-safe:animate-pulse dark:fill-on-container" />
            <circle cx={x} cy={y} r={4} className="fill-tint-yellow dark:fill-on-container" />
          </g>
        ))}

        {BIOMES.map((b) => (
          <g key={b.id} role="button" tabIndex={0} aria-label={`${b.name}: ${counts[b.id] ?? 0} milestones`} className="cursor-pointer" {...press(() => onOpenBiome(b.id))}>
            <text x={b.x} y={b.y - 52} textAnchor="middle" className={`${label} brand-tagline`} fontSize={18}>{b.name}</text>
          </g>
        ))}

        {markers.map(({ m, x, y }) => (
          <g key={m.id} role="button" tabIndex={0} aria-label={`${m.title}, ${m.year}`} className="cursor-pointer" {...press(() => onOpen(m))}>
            <title>{`${m.title} · ${m.year}`}</title>
            <circle cx={x} cy={y} r={13} className={m.status === "COMPLETED" ? "fill-accent stroke-surface" : m.status === "IN_PROGRESS" ? "fill-tint-yellow stroke-accent" : "fill-surface stroke-accent"} strokeWidth={3} strokeDasharray={m.status === "HORIZON" || m.status === "WISHLIST" ? "4 3" : undefined} />
            {progressOf(m) && <circle cx={x} cy={y} r={18} fill="none" className="stroke-accent" strokeWidth={3} pathLength={100} strokeDasharray={`${progressOf(m)!.ratio * 100} 100`} transform={`rotate(-90 ${x} ${y})`} />}
          </g>
        ))}
      </svg>
    </div>
  );
}

// Each area's landmark, drawn small and flat in the scheme's colours.
function Landmarks() {
  const [m, g, a, v, c, e, p] = BIOMES;
  return (
    <g aria-hidden className="stroke-muted" strokeWidth={1.5} strokeLinejoin="round">
      {/* Childhood Meadows: a cottage */}
      <rect x={m.x - 22} y={m.y - 10} width={44} height={30} className="fill-surface" />
      <polygon points={`${m.x - 28},${m.y - 10} ${m.x},${m.y - 34} ${m.x + 28},${m.y - 10}`} className="fill-tint-peach" />
      {/* Academy Grove: a campus between trees */}
      <rect x={g.x - 26} y={g.y - 16} width={52} height={34} className="fill-surface" />
      <polygon points={`${g.x - 32},${g.y - 16} ${g.x},${g.y - 36} ${g.x + 32},${g.y - 16}`} className="fill-container" />
      {[-48, 48].map((dx) => <circle key={dx} cx={g.x + dx} cy={g.y} r={14} className="fill-tint-mint" />)}
      {/* Gallop Arena & Highlands: hills and a pennant */}
      <polygon points={`${a.x - 60},${a.y + 20} ${a.x - 20},${a.y - 30} ${a.x + 20},${a.y + 20}`} className="fill-surface-strong" />
      <polygon points={`${a.x},${a.y + 20} ${a.x + 35},${a.y - 14} ${a.x + 70},${a.y + 20}`} className="fill-surface-muted" />
      <line x1={a.x - 20} y1={a.y - 30} x2={a.x - 20} y2={a.y - 58} />
      <polygon points={`${a.x - 20},${a.y - 58} ${a.x + 2},${a.y - 51} ${a.x - 20},${a.y - 44}`} className="fill-accent" />
      {/* Innovation Valley: towers */}
      {[[-30, 40], [-6, 58], [18, 30]].map(([dx, h]) => <rect key={dx} x={v.x + dx} y={v.y + 10 - h} width={20} height={h} className="fill-surface" />)}
      {/* The Sarvix Citadel: a keep with the stag crest */}
      <rect x={c.x - 34} y={c.y - 20} width={68} height={44} className="fill-surface" />
      <rect x={c.x - 12} y={c.y - 44} width={24} height={26} className="fill-surface" />
      <image href="/brand/sarvix-stag.webp" x={c.x - 18} y={c.y - 16} width={36} height={36} />
      {/* The Estate: a home and a stack of gold */}
      <rect x={e.x - 30} y={e.y - 10} width={48} height={32} className="fill-surface" />
      <polygon points={`${e.x - 36},${e.y - 10} ${e.x - 6},${e.y - 36} ${e.x + 24},${e.y - 10}`} className="fill-container" />
      {[0, 1, 2].map((i) => <rect key={i} x={e.x + 30 + (i === 2 ? 6 : i * 12)} y={e.y + 14 - (i === 2 ? 10 : 0)} width={12} height={8} className="fill-tint-yellow" />)}
      {/* Celestial Peaks: mountains and an observatory */}
      <polygon points={`${p.x - 80},${p.y + 30} ${p.x - 30},${p.y - 40} ${p.x + 20},${p.y + 30}`} className="fill-surface-strong" />
      <polygon points={`${p.x - 10},${p.y + 30} ${p.x + 40},${p.y - 20} ${p.x + 90},${p.y + 30}`} className="fill-surface-muted" />
      <path d={`M ${p.x - 46} ${p.y - 24} a 16 16 0 0 1 32 0 z`} className="fill-surface" />
    </g>
  );
}

const statusLabel = (value: string) => STATUSES.find((s) => s.value === value)?.label ?? value;

// One landmark's details: everything about the milestone, and for a goal a slider to move its progress.
export function LandmarkSheet({ m, onEdit, onSaved, onClose }: { m: Milestone; onEdit: () => void; onSaved: (text: string) => void; onClose: () => void }) {
  const display = useDisplay();
  const progress = progressOf(m);
  const keys = m.subCategory ? METRICS[m.subCategory]?.progress : undefined;
  const [value, setValue] = useState(progress?.current ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unit = m.subCategory ? METRICS[m.subCategory]?.unit : undefined;
  const fmt = (v: number) => formatAmount(v, "", display, { decimals: Number.isInteger(v) ? 0 : 1 }) + (unit ? ` ${unit}` : "");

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
        <button type="button" onClick={onEdit} className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 font-medium hover:bg-surface-muted"><AppIcon name="edit" size={16} />Edit</button>
      </div>
    </Modal>
  );
}

// An area of the realm: what it holds, each one a step to its details.
export function BiomeSheet({ biome, milestones, onOpen, onClose }: { biome: BiomeId; milestones: Milestone[]; onOpen: (m: Milestone) => void; onClose: () => void }) {
  const b = BIOMES.find((x) => x.id === biome)!;
  const here = milestones.filter((m) => biomeOf(m) === biome);
  return (
    <Modal title={b.name} onClose={onClose}>
      <p className="brand-tagline text-base text-muted">{b.blurb}</p>
      {here.length === 0 && <p className="text-sm text-muted">Nothing here yet. Add a milestone and it appears in its area of the map.</p>}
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
