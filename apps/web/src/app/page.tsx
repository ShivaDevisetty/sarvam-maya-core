import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, isAuthorizedUser, isMember } from "@/lib/auth";
import { MEMBER_HOME } from "@/lib/admins";
import { SarvixStag, SarvixWordmark, TAGLINE, TAGLINE_DETAIL } from "@/components/brand/SarvixLockup";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";

// The public landing page (ADR 0029, P05): who SARVIX is for, what it does, plans as a concept, privacy and questions.
// Signed in, it goes straight to the account's home. Sign-in works as always; joining stays by invitation, so "Request an
// invite" is a labelled placeholder with no form and no endpoint behind it. No data, no tracking, nothing per visitor.
export const metadata: Metadata = { title: "SARVIX CORE · Everything That Matters. One Place." };

const FEATURES: [IconName, string, string][] = [
  ["budget", "Cashflow", "Accounts in their own currencies, budgets, bills and how much is safe to spend until payday."],
  ["vault", "Vault", "Passwords kept encrypted; new ones are sealed in your own browser."],
  ["files", "Your own Drive", "Files stay in your Google Drive, not on our servers."],
  ["tasks", "To-Do and Calendar", "Plans, reminders and renewals in one place."],
  ["fitness", "Fitness and My Journey", "Measurements, goals and the milestones of your life."],
  ["identity", "My IDs", "Passports and licences, with a nudge before they expire."],
];

const FAQ: [string, string][] = [
  ["Can I sign up?", "Not yet. Accounts are by invitation from the owner, up to fifteen people in all."],
  ["Does SARVIX move money or connect to my bank?", "No. It records what you do elsewhere. There's no bank connection and no payment inside the app."],
  ["Is there AI reading my data?", "No. Nothing in SARVIX sends your records to an AI."],
  ["What does it cost?", "Nothing. Everyone is on Free with everything the app does. Plus is only an idea, and its prices are examples."],
];

export default async function Landing() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (session?.user && isAuthorizedUser(role)) redirect(isMember(role) ? MEMBER_HOME : "/dashboard");

  return (
    <main className="min-h-screen bg-[var(--bg)] [background-image:var(--sx-wash)] text-fg">
      <div className="mx-auto grid max-w-5xl gap-10 px-[max(16px,env(safe-area-inset-left))] pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="SARVIX CORE" className="flex items-center gap-3"><SarvixStag size={44} /><span className="hidden sm:inline"><SarvixWordmark tagline={false} /></span></Link>
          <Link href="/login" className="sx-press inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Sign in</Link>
        </header>

        <section className="sx-hero grid justify-items-center gap-4 rounded-card px-6 py-12 text-center">
          <h1 className="max-w-2xl text-[clamp(28px,5vw,44px)] font-semibold leading-tight [text-wrap:balance]">{TAGLINE}</h1>
          <p className="max-w-xl text-[15px] opacity-95">{TAGLINE_DETAIL} For you and the people you invite.</p>
          {/* True today: the Free plan has everything; data stays in each account and its own Drive; web, Android and the installed app on iPhone. */}
          <p className="text-sm font-medium opacity-95">Free · Private · Cross-platform (web &amp; mobile)</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/login" className="sx-press inline-flex min-h-[44px] items-center rounded-full bg-surface px-6 text-sm font-semibold text-fg">Sign in</Link>
            <button type="button" disabled aria-describedby="invite-note" className="min-h-[44px] cursor-not-allowed rounded-full border border-white/40 px-6 text-sm font-semibold">Request an invite</button>
          </div>
          <p id="invite-note" className="text-xs opacity-90">Placeholder: invitations come from the owner; there&apos;s no public sign-up.</p>
        </section>

        <section aria-labelledby="what" className="grid gap-4">
          <h2 id="what" className="text-2xl font-semibold">What it holds</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title} className="rounded-card bg-surface p-5 shadow-card">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-container text-on-container"><AppIcon name={icon} size={22} /></span>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="plans" className="grid gap-4">
          <h2 id="plans" className="text-2xl font-semibold">Plans</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-card bg-surface p-5 shadow-card"><p className="font-semibold">Free</p><p className="mt-1 text-2xl font-semibold">₹0</p><p className="mt-1 text-sm text-muted">Everything SARVIX does today.</p></div>
            <div className="rounded-card bg-container p-5 text-on-container shadow-card"><p className="font-semibold">Plus · a concept</p><p className="mt-1 text-2xl font-semibold">₹199 <span className="text-sm font-medium">/ month</span></p><p className="mt-1 text-xs font-semibold">Example price. Not for sale; nothing is locked.</p></div>
          </div>
        </section>

        <section aria-labelledby="privacy" className="grid gap-3 rounded-card bg-surface p-5 shadow-card sm:grid-cols-[auto_1fr]">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-container text-on-container"><AppIcon name="security" size={22} /></span>
          <div>
            <h2 id="privacy" className="text-lg font-semibold">Privacy and security</h2>
            <p className="mt-1 max-w-prose text-sm text-muted">Invite only. Every request is checked against your account and role. New Vault entries are sealed in your browser; files live in your own Google Drive. No ads, no bank sync and no AI reading your data.</p>
          </div>
        </section>

        <section aria-labelledby="faq" className="grid gap-2">
          <h2 id="faq" className="text-2xl font-semibold">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="rounded-2xl bg-surface px-5 py-3 shadow-card">
              <summary className="min-h-[44px] cursor-pointer content-center font-semibold">{q}</summary>
              <p className="pb-2 text-sm text-muted">{a}</p>
            </details>
          ))}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
          <span>SARVIX CORE</span>
          <span>Invite only. Nothing here is for sale.</span>
        </footer>
      </div>
    </main>
  );
}
