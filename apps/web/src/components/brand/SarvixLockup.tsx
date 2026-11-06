// The Sarvix brand: the same for every account, with nothing in Settings or the API to change it. The stag is a cut-out
// that keeps its own white face (public/brand/sarvix-stag.webp); SARVIX CORE is Bruno Ace SC with CORE small on the
// same baseline, and the tagline is Rajdhani (.brand-wordmark and .brand-tagline in globals.css).
export const TAGLINE = "Your whole world, one tap away.";

export function SarvixStag({ size, alt = "", className = "" }: { size: number; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed brand file in public/brand
    <img src="/brand/sarvix-stag.webp" alt={alt} width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-contain ${className}`} />
  );
}

// `large` is the sign-in size; `muted` colours the tagline for the surface it sits on; the startup screen drops it.
export function SarvixWordmark({ large = false, centered = false, muted = "text-muted", tagline = true }: { large?: boolean; centered?: boolean; muted?: string; tagline?: boolean }) {
  return (
    <span className={`grid min-w-0 leading-none ${centered ? "justify-items-center text-center" : ""}`}>
      <span className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className={`brand-wordmark ${large ? "text-[30px]" : "text-[21px]"}`}>SARVIX</span>
        <span className={`brand-wordmark tracking-[0.08em] ${large ? "text-sm" : "text-[11px]"}`}>CORE</span>
      </span>
      {tagline && <span className={`brand-tagline ${large ? "mt-2 text-[15px]" : "mt-1.5 text-xs"} ${muted}`}>{TAGLINE}</span>}
    </span>
  );
}
