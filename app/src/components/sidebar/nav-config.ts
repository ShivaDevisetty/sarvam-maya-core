import type { IconName } from "@/components/icons/iconRegistry";

export interface NavNode {
  id: string;
  label: string;
  icon?: IconName; // groups and top-level items only; sub-items show no icon
  route?: string; // leaf nodes only; may carry a query, e.g. "/settings?section=data"
  defaultActive?: boolean; // active when the route's query param is absent (e.g. the default settings section)
  children?: NavNode[];
  soon?: boolean; // page not built yet: shown with a "Soon" badge, not clickable. Remove the flag once the page exists.
}

// Both accounts are full admins and see every item.
// To add or rename a module, edit these arrays. Groups have `children`, leaves have `route`.
export const NAV: NavNode[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard", route: "/dashboard" },
  {
    id: "home", label: "Home", icon: "home",
    children: [
      { id: "calendar", label: "Calendar", route: "/calendar" },
      { id: "tasks", label: "To-Do", route: "/tasks" },
      { id: "notes", label: "Notes", route: "/notes" },
      { id: "files", label: "Files", route: "/files" },
      { id: "identity", label: "Identity & Legal", route: "/identity" },
    ],
  },
  {
    id: "health", label: "Health", icon: "health",
    children: [
      { id: "fitness", label: "Fitness", route: "/fitness" },
      { id: "habits", label: "Habits", route: "/habits" },
    ],
  },
  {
    id: "tracker", label: "Tracker", icon: "tracker",
    children: [
      { id: "deadlines", label: "Dates & Deadlines", route: "/deadlines" },
    ],
  },
  {
    id: "money", label: "Money", icon: "money",
    children: [
      { id: "expenses", label: "Expenses & Spending", route: "/expenses" },
      { id: "banking", label: "Banking & Accounts", route: "/banking" },
    ],
  },
  {
    id: "family", label: "Family & Contacts", icon: "family",
    children: [
      { id: "contacts", label: "Contacts & Network", route: "/contacts" },
      { id: "trips", label: "Trips", route: "/trips" },
    ],
  },
];

// Pinned to the bottom, under a divider. Sign out and the profile row are added by the Sidebar.
export const BOTTOM_NAV: NavNode[] = [
  { id: "used-repos", label: "Used Repos", icon: "used-repos", route: "/used-repos" },
  { id: "vault", label: "Vault", icon: "vault", route: "/vault" },
  {
    id: "settings", label: "Settings", icon: "settings",
    children: [
      { id: "profile", label: "Profile & Security", route: "/settings?section=account", defaultActive: true },
      { id: "preferences", label: "App Preferences", route: "/settings?section=preferences" },
      { id: "accounts", label: "Accounts", route: "/settings?section=admin" },
      { id: "storage", label: "Data & Storage", route: "/settings?section=data" },
    ],
  },
];
