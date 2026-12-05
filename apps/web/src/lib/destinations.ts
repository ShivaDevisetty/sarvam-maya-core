// Every place the app's navigation can send you, once (ADR 0029, untangle fix F1). The laptop rail (nav-config.ts), the
// phone's tabs and Menu grid (mobileNav.ts), the left drawer, favorites and recents (shortcuts.ts) and the command
// palette's pages read this list; the Flutter client's labels are compared with it by check:destinations. Who may open
// what stays with MEMBER_ROUTES (lib/admins.ts, roleCanOpen): this list never grants access.
// No "@/" imports: destinations.check.ts runs this under plain ts-node.

export type Place = "primary" | "module" | "account";
export type Destination = {
  id: string; // nav-config ids; saved layouts and the phone keep using them
  label: string;
  route: string;
  icon: string; // an AppIcon name (components/icons/iconRegistry.ts)
  place: Place;
  group?: string; // the rail's section heading
  blurb?: string; // the Menu grid's second line
};

export const DESTINATIONS: Destination[] = [
  { id: "dashboard", label: "Home", route: "/dashboard", icon: "home", place: "primary" },
  { id: "notes", label: "Notes", route: "/notes", icon: "notes", place: "primary", group: "Plan" },
  { id: "budget", label: "Cashflow", route: "/budget", icon: "budget", place: "primary", group: "Money" },
  { id: "vault", label: "Vault", route: "/vault", icon: "vault", place: "primary" },
  { id: "tasks", label: "To-Do", route: "/tasks", icon: "tasks", place: "module", group: "Plan", blurb: "Tasks & plans" },
  { id: "calendar", label: "Calendar", route: "/calendar", icon: "calendar", place: "module", group: "Plan", blurb: "Events & reminders" },
  { id: "fitness", label: "Fitness", route: "/fitness", icon: "fitness", place: "module", group: "Plan", blurb: "Measurements & goals" },
  { id: "journey", label: "My Journey", route: "/profile/journey", icon: "journey", place: "module", group: "Plan", blurb: "Life milestones" },
  { id: "banking", label: "Wealth", route: "/banking", icon: "bank", place: "module", group: "Money", blurb: "Accounts & net worth" },
  { id: "trips", label: "Travel", route: "/trips", icon: "trips", place: "module", group: "Places", blurb: "Trips & places" },
  { id: "files", label: "Files", route: "/files", icon: "files", place: "module", group: "Documents", blurb: "Your Google Drive" },
  { id: "identity", label: "My IDs", route: "/identity", icon: "identity", place: "module", group: "Documents", blurb: "Documents & expiry" },
  { id: "settings", label: "Settings", route: "/settings", icon: "settings", place: "account" },
  { id: "account", label: "Account", route: "/account", icon: "key", place: "account" },
];

export const PRIMARY = DESTINATIONS.filter((d) => d.place === "primary");
export const MODULES = DESTINATIONS.filter((d) => d.place === "module");
export const destinationById = (id: string) => DESTINATIONS.find((d) => d.id === id);
// The destination a path belongs to (the longest route that matches), or undefined.
export const destinationOf = (pathname: string) =>
  DESTINATIONS.filter((d) => pathname === d.route || pathname.startsWith(`${d.route}/`)).sort((a, b) => b.route.length - a.route.length)[0];

// Cashflow's five areas (docs/finance/feature-matrix.md) over its eleven tabs, which keep their names and routes.
export const CASHFLOW_AREAS: { id: string; label: string; tabs: string[] }[] = [
  { id: "money", label: "Money & Currencies", tabs: ["home", "transactions", "accounts", "remittances"] },
  { id: "planning", label: "Planning & Forecasts", tabs: ["planning", "goals"] },
  { id: "bills", label: "Bills & Subscriptions", tabs: ["subscriptions", "scheduled"] },
  { id: "debt", label: "Debt & Shared Money", tabs: ["loans"] },
  { id: "insights", label: "Insights", tabs: ["budgets", "all-spending"] },
];
export const areaOfTab = (tab: string) => CASHFLOW_AREAS.find((a) => a.tabs.includes(tab)) ?? CASHFLOW_AREAS[0];
