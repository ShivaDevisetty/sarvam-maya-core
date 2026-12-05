"use client";

import { useEffect, useId, useState } from "react";
import type { LookKind } from "@/lib/looks";
import { saveLook, useLooks } from "@/lib/useLooks";
import { CATEGORY_COLORS, onAccentFor } from "@/theme/palettes";
import { Chip } from "@/components/expenses/Chip";
import { CloseButton } from "@/components/ui/CloseButton";
import { IconPicker } from "@/components/ui/IconPicker";

// Something's category picture (or emoji) on its colour tile, from its saved look or the default for its name. Tap it to
// change the look. It is a button, so never put it inside another button or link: place it beside one.
export function LookBadge({ kind, lookKey, name, size = 36, editable = true }: { kind: LookKind; lookKey: string; name: string; size?: number; editable?: boolean }) {
  const { lookOf, isCustom } = useLooks();
  const look = lookOf(kind, lookKey, name);
  const [open, setOpen] = useState(false);
  if (!editable) return <Chip icon={look.icon} color={look.color} size={size} />;
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} aria-label={`Change the picture for ${name}`} title="Change picture"
        className="shrink-0 transition active:scale-95" style={{ borderRadius: Math.round(size * 0.3) }}>
        <Chip icon={look.icon} color={look.color} size={size} />
      </button>
      {open && <LookEditor kind={kind} lookKey={lookKey} name={name} initial={look} custom={isCustom(kind, lookKey)} onClose={() => setOpen(false)} />}
    </>
  );
}

// Sarvix's category editor without the name: the picture (tap to choose one or an emoji), its colours, and save.
function LookEditor({ kind, lookKey, name, initial, custom, onClose }: { kind: LookKind; lookKey: string; name: string; initial: { icon: string; color: string }; custom: boolean; onClose: () => void }) {
  const titleId = useId();
  const [icon, setIcon] = useState(initial.icon);
  const [color, setColor] = useState(initial.color);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") (picking ? setPicking(false) : onClose()); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [picking, onClose]);

  async function save(look: { icon: string; color: string } | null) {
    setSaving(true); setError("");
    const err = await saveLook(kind, lookKey, look);
    setSaving(false);
    if (err) setError(err); else onClose();
  }

  return (
    // Clicks stop here, so a row or card that holds the badge never sees them.
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="liquid-glass flex max-h-[92dvh] w-[min(520px,100%)] flex-col gap-5 overflow-y-auto rounded-[28px] p-6">
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="min-w-0 truncate text-2xl font-bold">{name}</h2>
          <CloseButton onClose={onClose} />
        </div>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setPicking(true)} aria-label="Choose picture" title="Choose picture" className="rounded-[22px] transition active:scale-95">
            <Chip icon={icon} color={color} size={72} />
          </button>
          <p className="text-sm text-muted">Tap the picture to choose another, or an emoji.</p>
        </div>
        <div>
          <p id={`${titleId}-colour`} className="mb-2 text-sm font-semibold text-muted">Colour</p>
          <div role="radiogroup" aria-labelledby={`${titleId}-colour`} className="flex flex-wrap items-center gap-2.5">
            {CATEGORY_COLORS.map((hex) => (
              <button key={hex} type="button" role="radio" aria-checked={color === hex} aria-label={hex} title={hex} onClick={() => setColor(hex)}
                className={`grid h-10 w-10 place-items-center rounded-full transition ${color === hex ? "ring-[3px] ring-fg ring-offset-2 ring-offset-[var(--bg)]" : "hover:scale-105"}`}
                style={{ background: hex, color: onAccentFor(hex) }}>
                {color === hex && "✓"}
              </button>
            ))}
            <label className="flex items-center gap-2 rounded-full bg-surface-muted py-1 ps-1 pe-3 text-sm">
              <input type="color" aria-label="Custom colour" value={color.toLowerCase()} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
              Custom
            </label>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        <div className="flex flex-col gap-2">
          <button type="button" disabled={saving} onClick={() => save({ icon, color })} className="w-full rounded-[20px] bg-accent py-4 text-base font-semibold disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
          {custom && <button type="button" disabled={saving} onClick={() => save(null)} className="w-full rounded-[20px] py-3 text-sm font-semibold text-muted hover:bg-surface-muted">Use the default picture</button>}
        </div>
      </div>
      {picking && <IconPicker value={icon} onPick={(value) => { setIcon(value); setPicking(false); }} onClose={() => setPicking(false)} />}
    </div>
  );
}
