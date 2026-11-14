"use client";

import { useState } from "react";
import clsx from "clsx";
import { brandDomain, monogram } from "@/lib/brandLogos";

// A merchant's, bank's or subscription's picture (ADR 0016): the brand's logo when the name is on the brand list
// (lib/brandLogos.ts, fetched through /api/logos), otherwise its first letter on one of the scheme's tints. Unknown names
// make no request at all, so typing "Swigg" stays local until it becomes "Swiggy". A logo that fails once (no token,
// Logo.dev has none) isn't asked for again this session. Decorative: the name is always written beside it.
const failed = new Set<string>();
const TINTS = ["bg-tint-mint", "bg-tint-peach", "bg-tint-lilac", "bg-tint-pink", "bg-tint-yellow"];

export function MerchantAvatar({ name, size = 40, className = "" }: { name: string; size?: number; className?: string }) {
  const domain = brandDomain(name);
  const [broken, setBroken] = useState<string | null>(null);
  const box = { width: size, height: size };

  if (domain && broken !== domain && !failed.has(domain)) {
    return (
      <span aria-hidden="true" style={box} className={clsx("grid shrink-0 place-items-center overflow-hidden rounded-full bg-white p-[12%] ring-1 ring-line", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small logo from our own route, cached by the browser */}
        <img src={`/api/logos?domain=${encodeURIComponent(domain)}`} alt="" loading="lazy" className="h-full w-full object-contain"
          onError={() => { failed.add(domain); setBroken(domain); }} />
      </span>
    );
  }
  const { initial, tint } = monogram(name);
  return (
    <span aria-hidden="true" style={{ ...box, fontSize: Math.round(size * 0.42) }}
      className={clsx("grid shrink-0 place-items-center rounded-full font-bold text-fg", TINTS[tint], className)}>
      {initial}
    </span>
  );
}
