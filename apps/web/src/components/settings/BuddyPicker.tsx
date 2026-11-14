"use client";

import { Check, Shuffle } from "@/components/icons/lucide";
import { BuddyArt } from "@/components/buddy/Buddy";
import { OUTFITS, useOutfit } from "@/components/buddy/outfits";

const GROUPS = [
  ["Everyday", "Rotate every 5 minutes in automatic mode"],
  ["Festivals", "Worn automatically on the day (Diwali, Holi, Christmas…), or pick one any time"],
  ["Achievements", "Part of the automatic rotation"],
] as const;

// Settings › Account basics › Buddy: every outfit, all unlocked. A click applies straight away (saved to the account,
// and the sidebar buddy changes with it); "Change every 5 minutes" returns to automatic.
export function BuddyPicker({ initial }: { initial: string | null }) {
  const { outfit, pinned, choose } = useOutfit(initial);
  return (
    <section id="buddy" className="flex scroll-mt-6 flex-col gap-3 text-sm sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-gray-500">Buddy</p>
          <p className="text-xs text-gray-500">The character beside your name in the phone menu. Changes apply immediately.</p>
        </div>
        <button type="button" onClick={() => choose(null)} aria-pressed={!pinned}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${!pinned ? "bg-accent text-on-accent shadow-sm" : "border border-line text-gray-600 hover:bg-surface-muted"}`}>
          <Shuffle size={15} />Change every 5 minutes{!pinned && <Check size={15} />}
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-card border border-line p-3">
        <span className="grid h-16 w-16 place-items-center rounded-2xl" style={{ background: "var(--sb-bg)" }}><BuddyArt mood="idle" outfit={outfit} still={false} size={48} /></span>
        <div>
          <p className="font-medium">{outfit.name}</p>
          <p className="text-xs text-gray-500">{pinned ? "Chosen by you" : "Automatic: changes on every 5-minute mark"}</p>
        </div>
      </div>

      {GROUPS.map(([group, hint]) => (
        <div key={group}>
          <p className="font-medium">{group} <span className="text-xs font-normal text-gray-500">· {hint}</span></p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
            {OUTFITS.filter((o) => o.group === group).map((o) => {
              const on = pinned === o.id;
              return (
                <button key={o.id} type="button" onClick={() => choose(o.id)} aria-pressed={on}
                  className={`relative flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-xs font-medium transition ${on ? "ring-2 ring-accent" : "hover:-translate-y-0.5 hover:shadow-md"}`}
                  style={{ background: "var(--sb-bg)", color: "var(--sb-text)" }}>
                  <BuddyArt mood="idle" outfit={o} still size={46} />
                  <span className="w-full truncate text-center">{o.name}</span>
                  {on && <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-on-accent"><Check size={12} /></span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
