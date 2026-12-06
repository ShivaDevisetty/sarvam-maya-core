// The SARVIX CORE brand (Brand Kit V3.2, ADR 0029): the same for every account, with nothing in Settings or the API to
// change it. The mark is the kit's swirl-S (public/brand/v3/mark-*.png); the wordmark is the kit's traced SVG (its
// custom split X can't be typed in Bruno Ace SC), light or dark to match the theme; the tagline is Rajdhani
// (.brand-tagline in globals.css). `SarvixStag` keeps its name so callers didn't change when the stag was retired.
export const TAGLINE = "Everything That Matters. One Place.";
// What the tagline stands for, wherever a line of description follows it (pages, the installed app, store listings).
export const TAGLINE_DETAIL = "Money, notes, tasks, passwords & more.";

export function SarvixStag({ size, alt = "", className = "" }: { size: number; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed brand file in public/brand
    <img src={size > 128 ? "/brand/v3/mark-512.png" : "/brand/v3/mark-256.png"} alt={alt} width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-contain ${className}`} />
  );
}

// `large` is the sign-in size; `muted` colours the tagline for the surface it sits on; the startup screen drops it.
// `onDark` picks the white wordmark whatever the theme (the teal sign-in hero).
export function SarvixWordmark({ large = false, centered = false, muted = "text-muted", tagline = true, onDark = false }: { large?: boolean; centered?: boolean; muted?: string; tagline?: boolean; onDark?: boolean }) {
  const height = large ? 44 : 30;
  const width = Math.round(height * (560 / 162));
  /* eslint-disable @next/next/no-img-element -- fixed brand files in public/brand */
  return (
    <span className={`grid min-w-0 leading-none ${centered ? "justify-items-center text-center" : ""}`}>
      <span role="img" aria-label="SARVIX CORE" className="inline-grid">
        {onDark ? (
          <img src="/brand/v3/wordmark-dark.svg" alt="" width={width} height={height} style={{ height, width: "auto" }} />
        ) : (
          <>
            <img src="/brand/v3/wordmark-light.svg" alt="" width={width} height={height} style={{ height, width: "auto" }} className="brand-wm-light" />
            <img src="/brand/v3/wordmark-dark.svg" alt="" width={width} height={height} style={{ height, width: "auto" }} className="brand-wm-dark" />
          </>
        )}
      </span>
      {tagline && <span className={`brand-tagline ${large ? "mt-2 text-[15px]" : "mt-1.5 text-xs"} ${muted}`}>{TAGLINE}</span>}
    </span>
  );
  /* eslint-enable @next/next/no-img-element */
}
