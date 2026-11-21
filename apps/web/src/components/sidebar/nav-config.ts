import type { IconName } from "@/components/icons/iconRegistry";

// A page link, or a small non-clickable section heading ("Plan", "Money", ...) that groups the links under it.
export type NavNode =
  | { id: string; label: string; icon: IconName; route: string; heading?: false }
  | { id: string; label: string; heading: true };

// One flat list: every module is one click away and has its own icon (also in the folded sidebar).
// To add or rename a module, edit these arrays; route ids stay the same when labels change.
export const NAV: NavNode[] = [
  { id: "dashboard", label: "Home", icon: "home", route: "/dashboard" },
  { id: "h-plan", label: "Plan", heading: true },
  { id: "calendar", label: "Calendar", icon: "calendar", route: "/calendar" },
  { id: "tasks", label: "To-Do", icon: "tasks", route: "/tasks" },
  { id: "notes", label: "Notes", icon: "notes", route: "/notes" },
  { id: "fitness", label: "Fitness", icon: "fitness", route: "/fitness" },
  { id: "journey", label: "My Journey", icon: "journey", route: "/profile/journey" },
  { id: "h-money", label: "Money", heading: true },
  { id: "budget", label: "Cashflow", icon: "budget", route: "/budget" },
  { id: "banking", label: "Wealth", icon: "bank", route: "/banking" },
  { id: "h-people", label: "Places", heading: true },
  { id: "trips", label: "Travel", icon: "trips", route: "/trips" },
  { id: "h-documents", label: "Documents", heading: true },
  { id: "files", label: "Files", icon: "files", route: "/files" },
  { id: "identity", label: "My IDs", icon: "identity", route: "/identity" },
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
export const BOTTOM_NAV: NavNode[] = [
  { id: "vault", label: "Vault", icon: "vault", route: "/vault" },
  { id: "settings", label: "Settings", icon: "settings", route: "/settings" },
];

// A member's bottom link, in place of Settings.
export const MEMBER_BOTTOM_NAV: NavNode[] = [{ id: "account", label: "Account", icon: "key", route: "/account" }];
