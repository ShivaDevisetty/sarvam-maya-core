import { SarvixStag, TAGLINE } from "@/components/brand/SarvixLockup";

// The signed-out pages (sign in, invite sign-up, recovery; 2026-11-21): the coral panel with the floating stag beside
// the form on laptops, above it as a header on phones and in the installed app. Colours, rings and waves live in
// theme/sarvix.css (.sx-auth-*); motion stops under reduced motion.
export function AuthShell({ children }: { children: React.ReactNode }) {
  // "Everything That Matters." over "One Place.": the tagline's two sentences on two lines.
  const [first, rest] = TAGLINE.split(/(?<=\.) /);
  return (
    <div className="sx-auth-page flex min-h-dvh items-stretch justify-center lg:items-center lg:p-6">
      <div className="sx-auth-shell grid w-full max-w-[1090px] overflow-hidden bg-surface lg:grid-cols-[1.04fr_0.96fr]">
        <section className="sx-auth-hero relative overflow-hidden" aria-hidden="true">
          <span className="sx-auth-ring sx-auth-ring-a" />
          <span className="sx-auth-ring sx-auth-ring-b" />
          <span className="sx-auth-ring sx-auth-ring-c" />
          <div className="sx-auth-hero-in relative z-10">
            <SarvixStag size={128} className="sx-auth-stag" />
            <p className="sx-auth-eyebrow">WELCOME TO SARVIX CORE</p>
            <p className="sx-auth-title brand-wordmark">{first}<br /><span>{rest}</span></p>
            <p className="sx-auth-copy">Money, plans, health and papers in one private place, for you and the people you invite.</p>
          </div>
          <span className="sx-auth-wave sx-auth-wave-back" />
          <span className="sx-auth-wave" />
        </section>
        <main className="flex items-center justify-center px-6 pb-10 pt-7 sm:px-12 lg:py-12">
          <div className="w-full max-w-[360px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
