"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cardHover, listContainer, listItem, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";

type Status = "implemented" | "reference";
type Repo = { name: string; url?: string; status: Status; what: string; how: string };

// Edit this list when a repo is added or its role changes. Dev tooling and reference material only;
// none of it runs in the app or on the Pi.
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
  { name: "Free Icon Resources", url: "https://github.com/noahelhadedy/free-icon-resources", status: "reference", what: "A curated list of free icon sets.", how: "Reference only, for finding more icon sets. Each linked set's license must be checked before use (docs/icon-sources.md)." },
  { name: "Public APIs", url: "https://github.com/public-apis/public-apis", status: "reference", what: "A list of free public APIs.", how: "Source for the API table in docs/free-resources.md, which lists free APIs the modules could use. Nothing is called yet." },
  { name: "Free for Dev", url: "https://github.com/ripienaar/free-for-dev", status: "reference", what: "A list of services with free tiers.", how: "Source for the service options in docs/free-resources.md and the Tailscale free-plan limits in docs/raspberry-pi.md." },
];

const STATUS: Record<Status, { label: string; className: string }> = {
  implemented: { label: "Implemented", className: "bg-emerald-200/70 text-emerald-800" },
  reference: { label: "Reference only", className: "bg-violet-200/70 text-violet-800" },
};

type Filter = "all" | Status;

export function UsedReposView() {
  const [filter, setFilter] = useState<Filter>("all");
  const count = (status: Status) => REPOS.filter((repo) => repo.status === status).length;
  const shown = filter === "all" ? REPOS : REPOS.filter((repo) => repo.status === filter);

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
      <div className="flex items-center gap-3">
        <IconChip icon="used-repos" tint="lilac" />
        <div>
          <h1 className="text-3xl font-bold">Used Repos</h1>
          <p className="text-sm text-gray-500">Open-source tools and references behind this project, and how each one is used.</p>
        </div>
      </div>

      <FilterPills<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: `All (${REPOS.length})` },
          { value: "implemented", label: `Implemented (${count("implemented")})` },
          { value: "reference", label: `Reference only (${count("reference")})` },
        ]}
      />

      <motion.div key={filter} variants={listContainer} initial="initial" animate="animate" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((repo) => (
          <motion.div key={repo.name} variants={listItem} {...cardHover}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">{repo.name}</h2>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS[repo.status].className}`}>{STATUS[repo.status].label}</span>
              </div>
              <p className="text-sm font-medium">{repo.what}</p>
              <p className="flex-1 text-sm text-gray-500">{repo.how}</p>
              {repo.url && (
                <a href={repo.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-medium text-accent">
                  View on GitHub <ArrowUpRight size={14} />
                </a>
              )}
            </Card>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
