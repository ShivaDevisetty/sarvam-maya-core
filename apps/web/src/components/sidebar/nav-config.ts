import type { IconName } from "@/components/icons/iconRegistry";
import { destinationById } from "../../lib/destinations"; // relative: navLayout.check.ts runs under plain ts-node

// A page link, or a small non-clickable section heading ("Plan", "Money", ...) that groups the links under it.
export type NavNode =
  | { id: string; label: string; icon: IconName; route: string; heading?: false }
  | { id: string; label: string; heading: true };

// A link's label, route and icon come from lib/destinations.ts (one list for every navigation surface); this file only
// orders them for the rail. Route ids stay the same when labels change.
const link = (id: string): NavNode => {
  const d = destinationById(id)!;
  return { id, label: d.label, icon: d.icon as IconName, route: d.route };
};

// One flat list: every module is one click away and has its own icon (also in the folded sidebar).
export const NAV: NavNode[] = [
  link("dashboard"),
  { id: "h-plan", label: "Plan", heading: true },
  link("calendar"),
  link("tasks"),
  link("notes"),
  link("fitness"),
  link("journey"),
  { id: "h-money", label: "Money", heading: true },
  link("budget"),
  link("banking"),
  { id: "h-people", label: "Places", heading: true },
  link("trips"),
  { id: "h-documents", label: "Documents", heading: true },
  link("files"),
  link("identity"),
];

// The section a page sits under ("Money" for /budget), for the laptop breadcrumb; null for pages outside a section.
export function sectionOf(pathname: string): string | null {
  let heading: string | null = null;
  for (const node of NAV) {
    if (node.heading) heading = node.label;
    else if (pathname === node.route || pathname.startsWith(`${node.route}/`)) return node.id === "dashboard" ? null : heading;
  }
  return null;
}

// The top bar's tabs (ADR 0024): each group with its links, in order. Links before the first heading make a group named
// after the first of them ("Home"); a group left with no links (all of them hidden from a member) is dropped.
export function groupsOf(nodes: NavNode[]): { label: string; links: Extract<NavNode, { route: string }>[] }[] {
  const groups: { label: string; links: Extract<NavNode, { route: string }>[] }[] = [];
  for (const node of nodes) {
    if (node.heading) groups.push({ label: node.label, links: [] });
    else if (groups.length) groups[groups.length - 1].links.push(node);
    else groups.push({ label: node.label, links: [node] });
  }
  return groups.filter((group) => group.links.length > 0);
}

// Pinned to the bottom, under a divider. Sign out and the profile row are added by the Sidebar.
// Settings is one link: its sections (and Credits, the old Used Repos page) live on the Settings page.
export const BOTTOM_NAV: NavNode[] = [link("vault"), link("settings")];

// A member's bottom link, in place of Settings.
export const MEMBER_BOTTOM_NAV: NavNode[] = [link("account")];
