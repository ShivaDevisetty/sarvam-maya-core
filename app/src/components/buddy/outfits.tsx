"use client";

import { useEffect, useState, type ReactNode } from "react";
import { autoOutfit, OUTFIT_INFO, ROTATE_MS, type OutfitInfo } from "@/lib/buddyOutfits";

// Drawings for the buddy's outfits (names, groups and festival dates are in lib/buddyOutfits.ts). Accessories are
// drawn in the buddy's 64×64 space: body x 10–54, y 12–54; eyes at (24,30) and (40,30); antenna tip at (34,3).
// Colours are fixed and bright, not palette tokens: the sidebar is dark in most palettes, so accessories must stand
// out against it as well as against the body.
export type Outfit = OutfitInfo & {
  hidesAntenna?: boolean;
  hidesEyes?: boolean;
  front?: ReactNode; // drawn over the face
  ambient?: "notes" | "steam"; // little idle animation beside the buddy
};

const INK = "#1f2937";
const GOLD = "#f2c14e";
const WHITE = "#f9fafb";

const ART: Record<string, Omit<Outfit, keyof OutfitInfo>> = {
  classic: {},
  headphones: { hidesAntenna: true, ambient: "notes", front: (<>
    <path d="M13 28 Q13 6 32 6 Q51 6 51 28" fill="none" stroke="#e5e7eb" strokeWidth={3.2} strokeLinecap="round" />
    <rect x="6" y="23" width="9" height="15" rx="3.5" fill="#0ea5e9" stroke="#e5e7eb" strokeWidth={1.4} />
    <rect x="49" y="23" width="9" height="15" rx="3.5" fill="#0ea5e9" stroke="#e5e7eb" strokeWidth={1.4} />
  </>) },
  party: { hidesAntenna: true, front: (<>
    <polygon points="22,14 42,14 32,-6" fill="#22c55e" />
    <path d="M28.6 3 L35.4 3 M25.8 9 L38.2 9" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" />
    <circle cx="32" cy="-6" r="3.2" fill="#f8d24a" />
    <circle cx="12" cy="8" r="1.4" fill="#f8d24a" /><circle cx="52" cy="6" r="1.4" fill="#38bdf8" /><circle cx="56" cy="14" r="1.1" fill="#f8d24a" />
  </>) },
  glasses: { front: (<>
    <circle cx="24" cy="30" r="6.6" fill="#ffffff" fillOpacity={0.12} stroke={INK} strokeWidth={2} />
    <circle cx="40" cy="30" r="6.6" fill="#ffffff" fillOpacity={0.12} stroke={INK} strokeWidth={2} />
    <path d="M30.6 29.5 Q32 28 33.4 29.5 M17.4 28.5 L11 26.5 M46.6 28.5 L53 26.5" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
  </>) },
  beanie: { hidesAntenna: true, front: (<>
    <path d="M11 24 Q11 6 32 6 Q53 6 53 24 Z" fill="#ef4444" />
    <path d="M22 9 L22 22 M32 6.5 L32 22 M42 9 L42 22" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={2} />
    <rect x="9.5" y="20" width="45" height="7" rx="3.5" fill="#dc2626" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.2} />
    <circle cx="32" cy="4" r="4.6" fill="#f3f4f6" />
  </>) },
  crown: { hidesAntenna: true, front: (<>
    <polygon points="17,15 19,2 25.5,9 32,0 38.5,9 45,2 47,15" fill={GOLD} stroke="#a87b12" strokeWidth={1.2} strokeLinejoin="round" />
    <circle cx="32" cy="10" r="1.8" fill="#e11d48" /><circle cx="24" cy="12" r="1.3" fill="#0ea5e9" /><circle cx="40" cy="12" r="1.3" fill="#0ea5e9" />
  </>) },
  coffee: { ambient: "steam", front: (<>
    <rect x="49" y="35" width="11" height="12" rx="2.2" fill="#f3f4f6" stroke="#9ca3af" strokeWidth={1.2} />
    <path d="M60 38 Q64.5 41 60 44" fill="none" stroke="#9ca3af" strokeWidth={2} />
    <ellipse cx="54.5" cy="35.6" rx="4.6" ry="1.2" fill="#6b4226" />
  </>) },
  shades: { hidesEyes: true, front: (<>
    <path d="M15.5 26 h15 v5.5 q0 4.5 -4.5 4.5 h-6 q-4.5 0 -4.5 -4.5 Z" fill="#111827" />
    <path d="M33.5 26 h15 v5.5 q0 4.5 -4.5 4.5 h-6 q-4.5 0 -4.5 -4.5 Z" fill="#111827" />
    <path d="M30.5 27.5 L33.5 27.5" stroke="#111827" strokeWidth={2} />
    <path d="M18.5 28 L22 28 M36.5 28 L40 28" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} strokeLinecap="round" />
  </>) },
  bowtie: { front: (<>
    <polygon points="32,52 23.5,47.5 23.5,56.5" fill="#e11d48" />
    <polygon points="32,52 40.5,47.5 40.5,56.5" fill="#e11d48" />
    <circle cx="32" cy="52" r="2.4" fill="#9f1239" />
  </>) },
  flower: { front: (<>
    {[[0, -2.8], [2.8, 0], [0, 2.8], [-2.8, 0]].map(([dx, dy]) => <circle key={`${dx}${dy}`} cx={34 + dx} cy={3 + dy} r="2.3" fill="#fda4af" />)}
    <circle cx="34" cy="3" r="1.7" fill="#fde047" />
  </>) },
  chef: { hidesAntenna: true, front: (<>
    <circle cx="23" cy="2" r="7" fill={WHITE} /><circle cx="32" cy="-2" r="8" fill={WHITE} /><circle cx="41" cy="2" r="7" fill={WHITE} />
    <rect x="17" y="3" width="30" height="11" rx="2" fill={WHITE} stroke="#d1d5db" strokeWidth={1} />
    <path d="M24 6 L24 13 M32 6 L32 13 M40 6 L40 13" stroke="#d1d5db" strokeWidth={1} />
  </>) },
  graduate: { hidesAntenna: true, front: (<>
    <rect x="20" y="8" width="24" height="7" rx="2" fill="#111827" />
    <polygon points="32,1 57,8 32,15 7,8" fill="#111827" stroke="#374151" strokeWidth={1} />
    <path d="M32 8 L51 10 L51 20" fill="none" stroke="#f8d24a" strokeWidth={1.6} strokeLinecap="round" />
    <circle cx="51" cy="21.5" r="2" fill="#f8d24a" />
  </>) },
  cowboy: { hidesAntenna: true, front: (<>
    <path d="M19 14 Q18 1 26 3 Q32 7 38 3 Q46 1 45 14 Z" fill="#b45309" />
    <rect x="19" y="10" width="26" height="3.2" fill="#78350f" />
    <ellipse cx="32" cy="14.5" rx="27" ry="4.5" fill="#a16207" />
  </>) },
  pirate: { hidesAntenna: true, front: (<>
    <path d="M11 22 Q11 6 32 6 Q53 6 53 22 Z" fill="#dc2626" />
    <circle cx="22" cy="13" r="1.5" fill={WHITE} /><circle cx="32" cy="10" r="1.5" fill={WHITE} /><circle cx="42" cy="13" r="1.5" fill={WHITE} /><circle cx="27" cy="18" r="1.3" fill={WHITE} /><circle cx="38" cy="18" r="1.3" fill={WHITE} />
    <polygon points="52,16 60,11 59,20" fill="#b91c1c" /><polygon points="52,17 61,22 56,26" fill="#b91c1c" />
    <path d="M13 23 L52 33" stroke="#111827" strokeWidth={1.4} />
    <ellipse cx="24" cy="30" rx="5.4" ry="5" fill="#111827" />
  </>) },
  scarf: { front: (<>
    <path d="M12 45 Q32 53 52 45 L52 51 Q32 59 12 51 Z" fill="#0ea5e9" />
    <rect x="39" y="48" width="8" height="14" rx="2" fill="#0284c7" />
    <path d="M39 53 L47 53 M39 57 L47 57" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1.4} />
  </>) },
  cap: { hidesAntenna: true, front: (<>
    <ellipse cx="10" cy="18" rx="9" ry="3.2" fill="#1d4ed8" />
    <path d="M12 21 Q12 5 32 5 Q52 5 52 21 Z" fill="#2563eb" />
    <path d="M32 5.5 L32 21" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={1.4} />
    <circle cx="32" cy="5.5" r="2" fill="#1d4ed8" />
  </>) },
  laptop: { front: (<>
    <rect x="17" y="40" width="30" height="17" rx="2.2" fill="#9ca3af" stroke="#6b7280" strokeWidth={1} />
    <circle cx="32" cy="48.5" r="2.3" fill="#e5e7eb" />
    <rect x="13" y="56.5" width="38" height="3.2" rx="1.6" fill="#6b7280" />
  </>) },
  umbrella: { hidesAntenna: true, front: (<>
    <path d="M6 6 Q32 -20 58 6 Q51.5 1 45 6 Q38.5 1 32 6 Q25.5 1 19 6 Q12.5 1 6 6 Z" fill="#0ea5e9" />
    <path d="M32 -7 L32 -10" stroke="#374151" strokeWidth={2} strokeLinecap="round" />
    <path d="M2 18 L1 22 M62 16 L61 20 M4 32 L3 36 M61 30 L60 34" stroke="#7dd3fc" strokeWidth={1.6} strokeLinecap="round" />
  </>) },
  astronaut: { hidesAntenna: true, front: (<>
    <circle cx="32" cy="32" r="28" fill="#bae6fd" fillOpacity={0.18} stroke="#e5e7eb" strokeWidth={3} />
    <path d="M14 22 Q17 12 27 8" fill="none" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={2.4} strokeLinecap="round" />
    <rect x="29" y="0" width="6" height="5" rx="1.5" fill="#e5e7eb" />
  </>) },
  detective: { hidesAntenna: true, front: (<>
    <path d="M18 13 Q18 1 32 1 Q46 1 46 13 Z" fill="#78716c" />
    <rect x="18" y="9" width="28" height="3.2" fill="#292524" />
    <ellipse cx="32" cy="13.5" rx="23" ry="3.8" fill="#57534e" />
    <circle cx="53" cy="41" r="5.2" fill="#ffffff" fillOpacity={0.25} stroke="#d1d5db" strokeWidth={1.8} />
    <path d="M56.8 44.8 L61.5 49.5" stroke="#78350f" strokeWidth={2.6} strokeLinecap="round" />
  </>) },
  diwali: { front: (<>
    <circle cx="54" cy="40" r="7.5" fill="#fde68a" fillOpacity={0.3} />
    <path d="M54 45 Q50.5 40 54 33.5 Q57.5 40 54 45 Z" fill="#fbbf24" />
    <path d="M54 44 Q52.6 41 54 37.5 Q55.4 41 54 44 Z" fill="#fff7ed" />
    <path d="M45 46 Q54 56 63 46 Z" fill="#d97706" stroke="#92400e" strokeWidth={1} />
  </>) },
  holi: { front: (<>
    <circle cx="18" cy="21" r="4" fill="#22c55e" fillOpacity={0.9} /><circle cx="45" cy="21" r="3.5" fill="#ec4899" fillOpacity={0.9} />
    <circle cx="41" cy="47" r="3.2" fill="#f59e0b" fillOpacity={0.9} /><circle cx="21" cy="47" r="3.2" fill="#0ea5e9" fillOpacity={0.9} />
    <circle cx="31" cy="15" r="2.6" fill="#ef4444" fillOpacity={0.9} />
    <circle cx="6" cy="18" r="1.6" fill="#ec4899" /><circle cx="59" cy="30" r="1.6" fill="#22c55e" /><circle cx="8" cy="40" r="1.4" fill="#f59e0b" /><circle cx="58" cy="10" r="1.4" fill="#0ea5e9" />
  </>) },
  sankranti: { front: (<>
    <path d="M54 14 Q46 24 56 32 Q49 38 54 44" fill="none" stroke="#e5e7eb" strokeWidth={1} />
    <polygon points="54,-8 63,3 54,14 45,3" fill="#ef4444" stroke="#991b1b" strokeWidth={1} />
    <path d="M54 -8 L54 14 M45 3 L63 3" stroke="#fde68a" strokeWidth={1} />
    <polygon points="56,32 60,30 59,35" fill="#f59e0b" /><polygon points="54,44 58,42 57,47" fill="#0ea5e9" />
  </>) },
  newyear: { front: (<>
    <polygon points="37,41 59,33 59,45" fill="#f59e0b" />
    <path d="M44 38.5 L44 43.5 M51 36 L51 44.5" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={1.6} />
    <circle cx="10" cy="6" r="1.6" fill="#38bdf8" /><circle cx="54" cy="6" r="1.6" fill="#f8d24a" /><circle cx="4" cy="22" r="1.4" fill="#22c55e" /><circle cx="61" cy="22" r="1.4" fill="#ef4444" />
    <path d="M20 4 L22 0 M44 2 L46 -2" stroke="#f8d24a" strokeWidth={1.4} strokeLinecap="round" />
  </>) },
  halloween: { hidesAntenna: true, front: (<>
    <polygon points="20,14 44,14 40,-9" fill="#111827" />
    <rect x="21" y="9.5" width="22" height="3.4" fill="#f97316" />
    <ellipse cx="32" cy="14.5" rx="25" ry="4.2" fill="#111827" />
    <path d="M4 34 Q7 30 10 34 Q7 32 4 34 Z M56 6 Q59 2 62 6 Q59 4 56 6 Z" fill="#e5e7eb" />
  </>) },
  santa: { hidesAntenna: true, front: (<>
    <polygon points="12,16 52,16 54,-6" fill="#dc2626" />
    <rect x="10" y="12.5" width="44" height="7" rx="3.5" fill={WHITE} />
    <circle cx="54" cy="-6" r="4.4" fill={WHITE} />
  </>) },
  birthday: { hidesAntenna: true, front: (<>
    <rect x="20" y="3" width="24" height="11" rx="2" fill="#fecdd3" stroke="#fb7185" strokeWidth={1} />
    <path d="M20 6 Q23 9 26 6 Q29 9 32 6 Q35 9 38 6 Q41 9 44 6 L44 3 L20 3 Z" fill={WHITE} />
    <rect x="30.6" y="-5" width="2.8" height="8" rx="1" fill="#38bdf8" />
    <ellipse cx="32" cy="-7" rx="1.8" ry="2.6" fill="#fbbf24" />
  </>) },
  hardhat: { hidesAntenna: true, front: (<>
    <path d="M12 18 Q12 3 32 3 Q52 3 52 18 Z" fill="#facc15" />
    <rect x="29.5" y="3" width="5" height="15" rx="1.5" fill="#fde047" />
    <rect x="7" y="16" width="50" height="4.5" rx="2.2" fill="#eab308" />
  </>) },
  trophy: { front: (<>
    <path d="M47 33 h14 v4 q0 7 -7 7 q-7 0 -7 -7 Z" fill={GOLD} stroke="#a87b12" strokeWidth={1} />
    <path d="M47 35 Q43 35 44 39 Q45 41 48 41 M61 35 Q65 35 64 39 Q63 41 60 41" fill="none" stroke="#a87b12" strokeWidth={1.4} />
    <rect x="52.5" y="44" width="3" height="4" fill="#a87b12" />
    <rect x="49" y="48" width="10" height="3.2" rx="1" fill="#a87b12" />
    <path d="M54 26 L55 28.5 L57.6 28.6 L55.6 30.2 L56.3 32.8 L54 31.4 L51.7 32.8 L52.4 30.2 L50.4 28.6 L53 28.5 Z" fill="#fde047" />
  </>) },
};

export const OUTFITS: Outfit[] = OUTFIT_INFO.map((info) => ({ ...info, ...ART[info.id] }));
const byId = (id: string | null | undefined) => OUTFITS.find((o) => o.id === id);

// Today's festival names from the India holiday feed (Diwali, Holi move every year). One request per page load.
let holidayNames: Promise<string[]> | null = null;
function todaysHolidays(): Promise<string[]> {
  holidayNames ??= (async () => {
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    try {
      const res = await fetch(`/api/holidays?year=${d.getFullYear()}`);
      const data: { holidays: { date: string; name: string; country: string }[] } = res.ok ? await res.json() : { holidays: [] };
      return data.holidays.filter((h) => h.date === key && h.country === "IN").map((h) => h.name);
    } catch { return []; }
  })();
  return holidayNames;
}

const EVENT = "buddy:outfit"; // keeps the sidebar buddy and Settings in step on the same page

// The outfit on now. `initial` is the account's saved choice (User.buddyOutfit; null = automatic). Automatic rotates
// every 5 minutes and wears the festival outfit on festival days. Choosing saves to the account.
// Starts on "classic" for the server render, then the browser picks the real one (no hydration mismatch).
export function useOutfit(initial: string | null = null): { outfit: Outfit; pinned: string | null; choose: (id: string | null) => void } {
  const [now, setNow] = useState<Date | null>(null);
  const [holidays, setHolidays] = useState<string[]>([]);
  const [pinned, setPinned] = useState<string | null>(byId(initial) ? initial : null);

  useEffect(() => {
    setNow(new Date());
    todaysHolidays().then(setHolidays);
    let timer = 0;
    const schedule = () => { timer = window.setTimeout(() => { setNow(new Date()); schedule(); }, ROTATE_MS - (Date.now() % ROTATE_MS) + 50); };
    schedule();
    const sync = (e: Event) => setPinned((e as CustomEvent<string | null>).detail);
    window.addEventListener(EVENT, sync);
    return () => { window.clearTimeout(timer); window.removeEventListener(EVENT, sync); };
  }, []);

  function choose(id: string | null) {
    setPinned(id);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
    fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ buddyOutfit: id }) }).catch(() => undefined);
  }

  const auto = now ? byId(autoOutfit(now, holidays).id)! : OUTFITS[0];
  return { outfit: byId(pinned) ?? auto, pinned, choose };
}
