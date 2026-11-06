"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { listContainer, listItem } from "@/lib/motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { SarvixStag } from "@/components/brand/SarvixLockup";
import type { IconName } from "@/components/icons/iconRegistry";

type Status = "implemented" | "reference";
type Repo = { name: string; url?: string; status: Status; what: string; how: string };

// Edit this list when a repo is added or its role changes. Dev tooling and reference material only;
// none of it runs in the app or on the server.
const REPOS: Repo[] = [
  { name: "Ponytail", url: "https://github.com/DietrichGebert/ponytail", status: "implemented", what: "A coding mode that picks the smallest solution that works.", how: "Plugin plus six skills in .claude/skills/ (ponytail, -review, -audit, -debt, -gain, -help). Active at session start." },
  { name: "Context7", url: "https://github.com/upstash/context7", status: "implemented", what: "Current library and API docs, fetched on demand.", how: "Installed as a plugin (MCP tools). CLAUDE.md tells the agent to use it for Next.js, Prisma, NextAuth, Tailwind and Docker questions." },
  { name: "Chrome DevTools MCP", url: "https://github.com/ChromeDevTools/chrome-devtools-mcp", status: "implemented", what: "Lets the agent drive and inspect a real Chrome.", how: ".mcp.json registers it with telemetry off. Used to check UI changes against the dev app; never pointed at the Vault." },
  { name: "Taste Skill", url: "https://github.com/leonxlnx/taste-skill", status: "implemented", what: "Anti-slop frontend design guidance.", how: "design-taste-frontend skill, pinned in skills-lock.json. Its dials feed the UI Design Direction in CLAUDE.md." },
  { name: "Impeccable", url: "https://github.com/pbakaus/impeccable", status: "implemented", what: "One /impeccable command with 24 design sub-commands (audit, critique, polish, layout).", how: "Skill and four agents in .claude/. Its hooks are off on purpose because they download a native binary; the project's design dials win over its bold defaults." },
  { name: "graphify", status: "implemented", what: "A knowledge graph of the codebase for fast questions.", how: "Installed in .graphify-venv, output in graphify-out/. Search and read hooks in .claude/settings.json; CLAUDE.md says to query it first." },
  { name: "frontend-design", status: "implemented", what: "Claude plugin for distinctive UI design.", how: "Installed as a Claude Code plugin; used when building or reshaping UI." },
  { name: "superpowers", status: "implemented", what: "Claude plugin with planning, debugging, TDD and review skills.", how: "Installed as a Claude Code plugin; its skills are available in every session." },
  { name: "3dicons", url: "https://github.com/realvjy/3dicons", status: "implemented", what: "Open-source (CC0) glossy 3D icons.", how: "41 icons resized to small WebP files in public/icons/3d. Power the \"3D Colorful\" style in Settings > Appearance > Icons; anything without a 3D version falls back to a line icon." },
  { name: "Rive Animated Icons", url: "https://github.com/nikkieke/rive_animated_icons", status: "implemented", what: "MIT-licensed animated icon set for the Rive runtime.", how: "Its icon-set.riv powers the \"Rive Animated\" style, played by the self-hosted Rive web runtime (no CDN). Icons animate on hover or click, not constantly." },
  { name: "Awesome Design MD", url: "https://github.com/VoltAgent/awesome-design-md", status: "implemented", what: "Curated collection of brand DESIGN.md design systems (Linear, Stripe, Apple, Raycast, Revolut, Airbnb, Notion).", how: "Stored in docs/design-systems/ and integrated into DESIGN.md to guide the visual craftsmanship, micro-interactions, and telemetry widgets across all dashboard modules." },
  { name: "heic-to", url: "https://github.com/hoppergee/heic-to", status: "implemented", what: "Converts iPhone HEIC/HEIF photos to JPEG in the browser (libheif, LGPL-3.0).", how: "Files > Photos: lazy-loaded only when a browser other than Safari has to show a HEIC photo; the conversion runs in the viewer's browser, never on the server." },
  { name: "Bruno Ace SC", url: "https://fonts.google.com/specimen/Bruno+Ace+SC", status: "implemented", what: "Display font by Astigmatic (SIL Open Font License).", how: "The SARVIX CORE wordmark (components/brand/SarvixLockup.tsx), served from the app through next/font." },
  { name: "Rajdhani", url: "https://fonts.google.com/specimen/Rajdhani", status: "implemented", what: "Sans font by Indian Type Foundry (SIL Open Font License).", how: "The Sarvix tagline under the wordmark, served from the app through next/font." },
  { name: "Wobnimo", url: "https://github.com/Pouryaak/wobnimo", status: "implemented", what: "Animated 3D mascots drawn with WebGL (MIT).", how: "Trial: Drift sits at the bottom left of the Home page (components/mood/HomeMascot.tsx), loaded only there, pinned to 0.2.0. Off in Settings › Home page, and hidden when Animations is off." },
  { name: "Motion (framer-motion)", url: "https://github.com/motiondivision/motion", status: "implemented", what: "Animation library for React (MIT).", how: "framer-motion 13 drives page entrances, list staggers, modals and the activity buddy. One MotionProvider in the dashboard layout honours the OS reduced-motion setting everywhere; presets live in lib/motion.ts." },
  { name: "UI UX Pro Max", url: "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill", status: "implemented", what: "Design-intelligence skill: 119 UX rules, styles, palettes and a pre-delivery checklist (MIT).", how: "Core skill copied into .claude/skills/ui-ux-pro-max (offline Python search, no network). Its checklist drove the full-app audit: reduced motion, pointer cursors, 24px tap targets (.hit), dark-card contrast. Its colour picks are ignored where they break the no-purple palette rule." },
  { name: "world-countries", url: "https://github.com/mledoze/countries", status: "implemented", what: "Country data and flags for every country (ODbL), the data REST Countries was built on.", how: "Bundled, server side only: country facts (capital, region, currency, languages, area) and SVG flags on the Trips bucket list, offline. Replaced REST Countries, which now needs an API key." },
  { name: "chrono-node", url: "https://github.com/wanasit/chrono", status: "implemented", what: "Natural-language date parser (MIT).", how: "Quick add in To Do and the Ctrl+K palette: \"dentist tomorrow 4pm\" becomes a task, event or deadline. English only, runs in the browser." },
  { name: "Tesseract.js", url: "https://github.com/naptha/tesseract.js", status: "implemented", what: "OCR in the browser (Apache-2.0).", how: "Scan a document (Identity) and Scan receipt (Expenses). The engine and English data are served by the app from /tesseract, so photos never leave the device." },
  { name: "Cashew", url: "https://github.com/jameskokoska/Cashew", status: "implemented", what: "Budget and expense app, copyright James Kokoska. Free software under the GNU GPL v3 (public/cashew/LICENSE), with no warranty.", how: "Money > Budget is Cashew's web build (version 5.4.3, commit 9cfbe50) with a small patch, apps/web/cashew.patch: no Google login, About moved here, and Settings > Budget opens its settings, where its licences and package notices are. Its credits: lead developer James Kokoska, database designer YuYing, graphics from Freepik, Font Awesome and pch.vector, built with Flutter, Drift and FL Charts, and translated by its community. The whole app follows its style (ADR 0008): colours, sidebar, buttons and settings. Spending's category pictures are Cashew's, by Freepik (flaticon.com/authors/freepik), and the sign-in picture is Cashew's, by pch.vector (freepik.com/author/pch-vector), as Cashew credits them." },
  { name: "Material Icons (Round)", url: "https://github.com/marella/material-design-icons", status: "implemented", what: "Google's Material icons as SVGs (Apache-2.0), the set Cashew uses.", how: "The default \"Cashew\" icon style: the shapes the app needs are copied into components/icons (materialIcons.ts, lucide.tsx), so nothing loads at runtime." },
  { name: "Material Color Utilities", url: "https://github.com/material-foundation/material-color-utilities", status: "implemented", what: "Google's Material 3 colour code (Apache-2.0).", how: "Builds the colour scheme from your accent colour exactly as Flutter 3.19's ColorScheme.fromSeed does in Cashew (src/theme/palettes.ts)." },
  { name: "Metropolis", url: "https://github.com/dw5/Metropolis", status: "implemented", what: "Typeface by Chris Simpson (public domain), one of Cashew's fonts.", how: "The app's font, self-hosted through next/font (src/app/fonts), also set in Budget and the Flutter app." },
  { name: "Free Icon Resources", url: "https://github.com/noahelhadedy/free-icon-resources", status: "reference", what: "A curated list of free icon sets.", how: "Reference only, for finding more icon sets. Each linked set's license must be checked before use (docs/icon-sources.md)." },
  { name: "Public APIs", url: "https://github.com/public-apis/public-apis", status: "implemented", what: "A list of free public APIs.", how: "Four APIs from its list are in use: Nager.Date (US holidays) and Google Calendar's India holiday feed in Calendar, Frankfurter (USD/INR rate, last rate stored for offline) for net worth, and Nominatim for placing Trips on the map. docs/free-resources.md has the rest." },
  { name: "Free for Dev", url: "https://github.com/ripienaar/free-for-dev", status: "reference", what: "A list of services with free tiers.", how: "Source for the service options in docs/free-resources.md." },
];

const STATUS: Record<Status, { label: string; icon: IconName }> = {
  implemented: { label: "Implemented", icon: "used-repos" },
  reference: { label: "Reference only", icon: "link" },
};

type Filter = "all" | Status;
const PROJECT = { owner: "ShivaDevisetty", name: "sarvam-maya-core", url: "https://github.com/ShivaDevisetty/sarvam-maya-core" };

// "https://github.com/owner/repo" -> "owner/repo"; tools without a repo say where they come from.
const slug = (repo: Repo) => repo.url?.replace("https://github.com/", "") ?? "Claude Code plugin / local install";

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-full w-full">
      <path d="M12,2A10,10 0 0,0 2,12C2,16.42 4.87,20.17 8.84,21.5C9.34,21.58 9.5,21.27 9.5,21C9.5,20.77 9.5,20.14 9.5,19.31C6.73,19.91 6.14,17.97 6.14,17.97C5.68,16.81 5.03,16.5 5.03,16.5C4.12,15.88 5.1,15.9 5.1,15.9C6.1,15.97 6.63,16.93 6.63,16.93C7.5,18.45 8.97,18 9.54,17.76C9.63,17.11 9.89,16.67 10.17,16.42C7.95,16.17 5.62,15.31 5.62,11.5C5.62,10.39 6,9.5 6.65,8.79C6.55,8.54 6.2,7.5 6.75,6.15C6.75,6.15 7.59,5.88 9.5,7.17C10.29,6.95 11.15,6.84 12,6.84C12.85,6.84 13.71,6.95 14.5,7.17C16.41,5.88 17.25,6.15 17.25,6.15C17.8,7.5 17.45,8.54 17.35,8.79C18,9.5 18.38,10.39 18.38,11.5C18.38,15.32 16.04,16.16 13.81,16.41C14.17,16.72 14.5,17.33 14.5,18.26C14.5,19.6 14.5,20.68 14.5,21C14.5,21.27 14.66,21.59 15.17,21.5C19.14,20.16 22,16.42 22,12A10,10 0 0,0 12,2Z" />
    </svg>
  );
}

// Threshold filters that turn the blurred gradient into a crisp glow (the spinning border).
function GlowFilters() {
  return (
    <svg aria-hidden="true" style={{ position: "absolute", width: 0, height: 0 }}>
      <filter id="rw-unopaq" y="-100%" height="300%" x="-100%" width="300%"><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 5 0" /></filter>
      <filter id="rw-unopaq2" y="-100%" height="300%" x="-100%" width="300%"><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 10 0" /></filter>
      <filter id="rw-unopaq3" y="-100%" height="300%" x="-100%" width="300%"><feColorMatrix values="1 0 0 1 0 0 1 0 1 0 0 0 1 1 0 0 0 0 2 0" /></filter>
    </svg>
  );
}

export function UsedReposView() {
  const [filter, setFilter] = useState<Filter>("all");
  const count = (status: Status) => REPOS.filter((repo) => repo.status === status).length;
  const shown = filter === "all" ? REPOS : REPOS.filter((repo) => repo.status === filter);
  const tabs: { value: Filter; label: string; icon: IconName; n: number }[] = [
    { value: "all", label: "All", icon: "list", n: REPOS.length },
    { value: "implemented", label: "Implemented", icon: "used-repos", n: count("implemented") },
    { value: "reference", label: "Reference only", icon: "link", n: count("reference") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold">Credits</h2>
        <p className="text-sm text-gray-500">Open-source tools and references behind this project, and how each one is used.</p>
      </div>

      <GlowFilters />
      <div className="rw mx-auto mt-6 w-full max-w-5xl">
        <div className="rw-spin rw-spin-blur" />
        <div className="rw-spin rw-spin-intense" />
        <div className="rw-backdrop" />
        <div className="rw-border"><div className="rw-spin rw-spin-inside" /></div>
        <div className="rw-card">
          <div className="rw-header">
            <div className="rw-top">
              <a href={PROJECT.url} target="_blank" rel="noreferrer" className="rw-gh" aria-label="This project on GitHub"><GitHubMark /></a>
              <div className="rw-repo">
                <a href={`https://github.com/${PROJECT.owner}`} target="_blank" rel="noreferrer">{PROJECT.owner}</a>
                <span className="rw-slash">/</span>
                <a href={PROJECT.url} target="_blank" rel="noreferrer" className="rw-name">{PROJECT.name}</a>
              </div>
              <div className="flex-1" />
              <span className="rw-icon max-sm:hidden" title="Implemented"><AppIcon name="used-repos" size={14} />{count("implemented")}</span>
              <span className="rw-icon max-sm:hidden" title="Reference only"><AppIcon name="link" size={14} />{count("reference")}</span>
              <span className="rw-pfp" aria-hidden="true"><SarvixStag size={20} /></span>
            </div>
            <div role="tablist" aria-label="Filter repos" className="rw-tabs">
              {tabs.map((tab) => (
                <button key={tab.value} type="button" role="tab" aria-selected={filter === tab.value} onClick={() => setFilter(tab.value)} className="rw-tab">
                  <AppIcon name={tab.icon} size={15} />{tab.label}<span className="rw-count">{tab.n}</span>
                </button>
              ))}
            </div>
          </div>

          <motion.ul key={filter} variants={listContainer} initial="initial" animate="animate" role="tabpanel" className="rw-list">
            {shown.map((repo) => (
              <motion.li key={repo.name} variants={listItem} className="rw-row">
                <span className={`rw-row-icon is-${repo.status}`}><AppIcon name={STATUS[repo.status].icon} size={16} /></span>
                <div className="min-w-0 flex-1">
                  {repo.url
                    ? <a href={repo.url} target="_blank" rel="noreferrer" className="rw-title">{repo.name}</a>
                    : <span className="rw-title">{repo.name}</span>}
                  <p className="rw-desc">{slug(repo)} · {repo.what}</p>
                  <p className="rw-how">{repo.how}</p>
                </div>
                <span className={`rw-label is-${repo.status}`}>{STATUS[repo.status].label}</span>
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </div>
    </div>
  );
}
