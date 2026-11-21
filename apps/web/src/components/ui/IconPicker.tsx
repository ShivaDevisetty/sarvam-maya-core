"use client";

import { useMemo, useState } from "react";
import { categoryIconUrl, isEmoji, searchCategoryIcons } from "@/lib/categoryIcons";
import { CloseButton } from "@/components/ui/CloseButton";

// Sarvix's icon sheet: search its pictures by name or tag, or type one emoji.
export function IconPicker({ value, onPick, onClose }: { value: string; onPick: (icon: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [emoji, setEmoji] = useState(value.startsWith("emoji:") ? value.slice(6) : "");
  const names = useMemo(() => searchCategoryIcons(query), [query]);
  const emojiOk = isEmoji(emoji.trim());
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Choose icon" className="liquid-glass flex max-h-[85dvh] w-[min(560px,100%)] flex-col gap-4 rounded-[28px] p-6">
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold">Choose icon</h3>
          <CloseButton onClose={onClose} />
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pictures" aria-label="Search pictures" autoFocus
          className="rounded-[15px] bg-surface-muted px-5 py-3.5 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent" />
        <div className="grid min-h-0 grid-cols-5 gap-2 overflow-y-auto sm:grid-cols-7">
          {names.map((name) => (
            <button key={name} type="button" onClick={() => onPick(name)} aria-label={name} title={name}
              className={`grid aspect-square place-items-center rounded-2xl ${value === name ? "bg-container ring-2 ring-accent" : "bg-surface-muted hover:bg-surface-strong"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- small static picture from public/category-icons */}
              <img src={categoryIconUrl(name)} alt="" width={36} height={36} loading="lazy" decoding="async" />
            </button>
          ))}
          {names.length === 0 && <p className="col-span-full py-6 text-center text-sm text-muted">No pictures match. Try an emoji below.</p>}
        </div>
        <div className="flex items-center gap-2">
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="Or type one emoji 🍕" aria-label="Emoji" maxLength={16}
            className="min-w-0 flex-1 rounded-[15px] bg-surface-muted px-5 py-3.5 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent" />
          <button type="button" disabled={!emojiOk} onClick={() => onPick(`emoji:${emoji.trim()}`)} className="rounded-full bg-accent px-5 py-3.5 text-sm font-semibold disabled:opacity-50">Use emoji</button>
        </div>
      </div>
    </div>
  );
}
