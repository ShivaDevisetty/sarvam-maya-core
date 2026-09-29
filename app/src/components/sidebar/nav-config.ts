import type { IconName } from "@/components/icons/iconRegistry";

// Module keys: the lowercased ModuleName enum values in prisma/schema.prisma
export type ModuleKey =
  | "dashboard" | "fitness" | "calendar" | "deadlines" | "tasks" | "notes" | "files" | "identity"
  | "visa_tracker" | "finance" | "banking" | "subscriptions" | "bills"
  | "habits" | "family" | "travel" | "vault" | "settings";

export interface NavNode {
  id: string;
  label: string;
  icon?: IconName; // groups and top-level items only; sub-items show no icon
  route?: string; // leaf nodes only; may carry a query, e.g. "/settings?section=data"
  permissionKey?: ModuleKey | ModuleKey[]; // leaf nodes only; a non-admin would need any one of them. A group shows if any child shows.
  adminOnly?: boolean; // hidden from non-admins no matter what permissions are set
  defaultActive?: boolean; // active when the route's query param is absent (e.g. the default settings section)
  children?: NavNode[];
  soon?: boolean; // page not built yet: shown with a "Soon" badge, not clickable. Remove the flag once the page exists.
}

// Admins (both current accounts) see every item. A non-admin would see only items whose permissionKey was enabled;
// an item with no permissionKey (no matching module yet) is visible to Admin only.
// To add or rename a module, edit these arrays. Groups have `children`, leaves have `route`.
export const NAV: NavNode[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard", route: "/dashboard", permissionKey: "dashboard" },
  {
    id: "home", label: "Home", icon: "home",
    children: [
      { id: "calendar", label: "Calendar", route: "/calendar", permissionKey: "calendar" },
      { id: "tasks", label: "To-Do", route: "/tasks", permissionKey: "tasks" },
      { id: "notes", label: "Notes", route: "/notes", permissionKey: "notes" },
      { id: "files", label: "Files", route: "/files", permissionKey: "files" },
      { id: "identity", label: "Identity & Legal", route: "/identity", permissionKey: "identity" },
    ],
  },
  {
    id: "health", label: "Health", icon: "health",
    children: [
      { id: "fitness", label: "Fitness", route: "/fitness", permissionKey: "fitness" },
      { id: "habits", label: "Habits", route: "/habits", permissionKey: "habits" },
    ],
  },
  {
    id: "tracker", label: "Tracker", icon: "tracker",
    children: [
      { id: "deadlines", label: "Dates & Deadlines", route: "/deadlines", permissionKey: "deadlines" },
    ],
  },
  {
    id: "money", label: "Money", icon: "money",
    children: [
      { id: "expenses", label: "Expenses & Spending", route: "/expenses", permissionKey: "finance" },
      { id: "banking", label: "Banking & Accounts", route: "/banking", permissionKey: "banking" },
    ],
  },
  {
    id: "family", label: "Family & Contacts", icon: "family",
    children: [
      { id: "contacts", label: "Contacts & Network", route: "/contacts", permissionKey: "family" },
      { id: "trips", label: "Trips", route: "/trips", permissionKey: "travel" },
    ],
  },
];

// Pinned to the bottom, under a divider. Sign out and the profile row are added by the Sidebar.
export const BOTTOM_NAV: NavNode[] = [
  { id: "used-repos", label: "Used Repos", icon: "used-repos", route: "/used-repos", adminOnly: true },
  { id: "vault", label: "Vault", icon: "vault", route: "/vault", permissionKey: "vault" },
  {
    id: "settings", label: "Settings", icon: "settings",
    children: [
      { id: "profile", label: "Profile & Security", route: "/settings?section=account", permissionKey: "settings", defaultActive: true },
      { id: "preferences", label: "App Preferences", route: "/settings?section=preferences", permissionKey: "settings" },
      { id: "permissions", label: "Permissions", route: "/settings?section=admin", permissionKey: "settings", adminOnly: true },
      { id: "backup", label: "Data & Backup", route: "/settings?section=data", permissionKey: "settings" },
    ],
  },
];
