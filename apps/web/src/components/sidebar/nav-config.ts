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
  { id: "expenses", label: "Spending", icon: "expenses", route: "/expenses" },
  { id: "budget", label: "Budget", icon: "budget", route: "/budget" },
  { id: "banking", label: "Net Worth", icon: "bank", route: "/banking" },
  { id: "h-people", label: "People & Places", heading: true },
  { id: "contacts", label: "Contacts", icon: "family", route: "/contacts" },
  { id: "trips", label: "Travel", icon: "trips", route: "/trips" },
  { id: "h-documents", label: "Documents", heading: true },
  { id: "files", label: "Files", icon: "files", route: "/files" },
  { id: "identity", label: "My IDs", icon: "identity", route: "/identity" },
];

// The section a page sits under ("Money" for /expenses), for the laptop breadcrumb; null for pages outside a section.
export function sectionOf(pathname: string): string | null {
  let heading: string | null = null;
  for (const node of NAV) {
    if (node.heading) heading = node.label;
    else if (pathname === node.route || pathname.startsWith(`${node.route}/`)) return node.id === "dashboard" ? null : heading;
  }
  return null;
}

// Pinned to the bottom, under a divider. Sign out and the profile row are added by the Sidebar.
// Settings is one link: its sections (and Credits, the old Used Repos page) live on the Settings page.
export const BOTTOM_NAV: NavNode[] = [
  { id: "vault", label: "Vault", icon: "vault", route: "/vault" },
  { id: "settings", label: "Settings", icon: "settings", route: "/settings" },
];

// A member's bottom link, in place of Settings.
export const MEMBER_BOTTOM_NAV: NavNode[] = [{ id: "account", label: "Account", icon: "key", route: "/account" }];
