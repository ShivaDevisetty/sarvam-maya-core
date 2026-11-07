"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { listContainer, listItem } from "@/lib/motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { SarvixStag } from "@/components/brand/SarvixLockup";
import type { IconName } from "@/components/icons/iconRegistry";
import credits from "@/data/credits.json";

type Status = "implemented" | "reference";
type Kind = "app" | "build" | "mobile" | "asset" | "font" | "tool" | "reference";
type Repo = { name: string; url?: string; licence?: string; kind: Kind; status: Status; what: string; how: string };

// Everything the project is built with or on, from src/data/credits.json (the README's credits come from the same
// file; scripts/credits.mjs keeps both in step with the dependencies).
// check:credits refuses an unknown status; a bad one that slipped through shows as a reference instead of crashing.
const REPOS = (credits.entries as Repo[]).map((repo) => (["implemented", "reference"].includes(repo.status) ? repo : { ...repo, status: "reference" as const }));

const STATUS: Record<Status, { label: string; icon: IconName }> = {
  implemented: { label: "Implemented", icon: "used-repos" },
  reference: { label: "Reference only", icon: "link" },
};

// The list is long, so it's split by what each credit is for; each row still shows whether it's implemented.
const GROUPS: { value: string; label: string; icon: IconName; kinds: Kind[] }[] = [
  { value: "web", label: "Web app", icon: "dashboard", kinds: ["app", "build"] },
  { value: "mobile", label: "Flutter app", icon: "phone", kinds: ["mobile"] },
  { value: "looks", label: "Icons & fonts", icon: "image", kinds: ["asset", "font"] },
  { value: "tools", label: "Tools", icon: "settings", kinds: ["tool"] },
  { value: "references", label: "References", icon: "link", kinds: ["reference"] },
];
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
  const [filter, setFilter] = useState("all");
  const count = (status: Status) => REPOS.filter((repo) => repo.status === status).length;
  const inGroup = (value: string) => REPOS.filter((repo) => GROUPS.find((g) => g.value === value)?.kinds.includes(repo.kind));
  const shown = filter === "all" ? REPOS : inGroup(filter);
  const tabs = [
    { value: "all", label: "All", icon: "list" as IconName, n: REPOS.length },
    ...GROUPS.map((g) => ({ value: g.value, label: g.label, icon: g.icon, n: inGroup(g.value).length })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold">Credits</h2>
        <p className="text-sm text-muted">Open-source tools and references behind this project, and how each one is used.</p>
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
            <div role="tablist" aria-label="Filter credits" className="rw-tabs">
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
                  <p className="rw-desc">{slug(repo)}{repo.licence ? ` · ${repo.licence}` : ""} · {repo.what}</p>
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
