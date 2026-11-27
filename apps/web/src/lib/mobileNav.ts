// Phone navigation (docs/mobile-ui/README.md): the floating capsule's four primary pages plus Menu, and the eight
// modules in the left drawer. Primary pages show the capsule; a module, Account and Settings open full screen with a
// way back to the last primary page. Desktop is unaffected (the rail lists every page). Ids are nav-config.ts ids.
// No "@/" imports: mobileNav.check.ts runs this under plain ts-node.

export const PRIMARY_IDS = ["dashboard", "notes", "budget", "vault"] as const;
export const DRAWER_IDS = ["tasks", "calendar", "fitness", "journey", "banking", "trips", "files", "identity"] as const;
export const PRIMARY_ROUTES = ["/dashboard", "/notes", "/budget", "/vault"] as const;
// Shorter names in the capsule.
export const PRIMARY_LABEL: Record<string, string> = { dashboard: "Home" };

const LAST_KEY = "sx-last-primary";

export function onRoute(route: string, pathname: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

// The primary page a path belongs to, or null for a module, Account or Settings (full screen, no capsule).
export function primaryOf(pathname: string): string | null {
  return PRIMARY_ROUTES.find((route) => onRoute(route, pathname)) ?? null;
}

// Where "back" goes from a full-screen page: the primary page last open in this tab, if this account may open it.
export function lastPrimary(canOpen: (route: string) => boolean = () => true, fallback = "/dashboard"): string {
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(LAST_KEY); } catch { /* storage blocked: the fallback */ }
  return saved && (PRIMARY_ROUTES as readonly string[]).includes(saved) && canOpen(saved) ? saved : fallback;
}

export function rememberPrimary(pathname: string) {
  const route = primaryOf(pathname);
  if (!route) return;
  try { sessionStorage.setItem(LAST_KEY, route); } catch { /* not remembered */ }
}

// A right swipe that starts at the screen's left edge opens the drawer; a left swipe closes it. Mostly sideways, so a
// vertical scroll never counts. EDGE is narrow so most of the screen keeps its own gestures.
export const EDGE = 24;
export const SWIPE = 56;
export function swipeOpens(startX: number, dx: number, dy: number) {
  return startX <= EDGE && dx >= SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5;
}
export function swipeCloses(dx: number, dy: number) {
  return dx <= -SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5;
}
