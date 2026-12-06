"use client";

import { APP_VERSION, BUILD_ID } from "@/lib/pwa";
import { TAGLINE } from "@/components/brand/SarvixLockup";

// Settings › About (since 2026-11-18): the app's own screen, laid out like Sarvix's About (the owner's choice): logo
// and name at the top, centred bold headings, soft rounded boxes with centred text, the developer card with a large
// name, the tools three to a row. Plain text only: nothing here links anywhere. Sarvix is credited in Settings ›
// Credits, and its licence notice stays in its own Settings screen (Settings › Settings), where it still runs.
const DETAILS: [string, string][] = [
  ["Sarvix Core", "A personal dashboard for your whole world: Calendar, To-Do, Notes, Fitness, My Journey, Cashflow, Wealth, Travel, Files, My IDs and Vault."],
  ["Where it runs", "Vercel and Neon; your files stay in your own Google Drive."],
];
const GRAPHICS: [string, string?][] = [
  ["Two-colour icons from Lucide"],
  ["Rounded icons from Material Icons by Google"],
  ["Category pictures from Flaticon by Freepik"],
  ["Fonts", "Metropolis, Bruno Ace SC, Rajdhani"],
];
const TOOLS = ["Next.js", "React", "Prisma", "Neon Postgres", "Vercel", "NextAuth", "Tailwind CSS", "Motion", "Leaflet & OpenStreetMap", "Google Drive API", "Flutter", "Frankfurter exchange rates"];

function Box({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-2xl bg-surface-muted px-3 py-4 text-center">
      <p className="text-base font-bold text-fg">{title}</p>
      {text && <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>}
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 mt-4 text-center text-xl font-bold text-fg">{children}</h3>;

export function AboutPanel() {
  return (
    <div className="space-y-6">
      <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2">
            <img src="/icons/icon-192.png" alt="" width={70} height={70} className="h-[70px] w-[70px]" />
            <div>
              <p className="text-2xl font-bold text-fg">Sarvix Core</p>
              <p className="text-sm text-fg">{TAGLINE}</p>
              {BUILD_ID !== "dev" && <p className="text-sm text-muted">Version {APP_VERSION} · release {BUILD_ID}</p>}
            </div>
          </div>
          <Heading>App Details</Heading>
          {DETAILS.map(([title, text]) => <Box key={title} title={title} text={text} />)}
        </section>

        <section className="space-y-2 max-md:border-t max-md:border-line max-md:pt-4">
          <Heading>Development Team</Heading>
          <div className="rounded-2xl bg-surface-muted px-3 py-4 text-center">
            <p className="text-lg font-bold text-fg">Lazy Developer</p>
            <p className="text-3xl font-bold text-accent">Shiva Devisetty</p>
            <p className="break-words text-base text-muted">tejadevisetti007@gmail.com</p>
          </div>
          <p className="pt-2 text-center text-sm text-fg">Made in India</p>
          <div className="border-t border-line pt-2">
            <Heading>Graphics</Heading>
            <div className="space-y-2">{GRAPHICS.map(([title, text]) => <Box key={title} title={title} text={text} />)}</div>
          </div>
        </section>
      </div>

      <section className="border-t border-line pt-2">
        <Heading>Major Tools</Heading>
        <div className="grid gap-2 sm:grid-cols-3">{TOOLS.map((tool) => <Box key={tool} title={tool} />)}</div>
      </section>
    </div>
  );
}
