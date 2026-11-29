// There must always be at least one working admin. Any action that would disable, delete or lock out an account
// asks this first: true when at least one admin is left after removing `removed` of `adminsNow`.
export function leavesAnAdmin(adminsNow: number, removed: number) {
  return adminsNow - removed >= 1;
}

// Login rate limit (lib/auth.ts): refused once one email has 5 failed sign-ins, or one IP address 20, in the window.
// A wrong current password on /api/user/password counts too, so a stolen phone can't guess its way to a new one.
export const LOGIN_WINDOW_MS = 15 * 60_000;
export const tooManyAttempts = (byEmail: number, byIp: number) => byEmail >= 5 || byIp >= 20;
// Sign-in: a browser that signed in to this account before (lib/trustedDevice.ts) isn't held by the per-email lock, so
// someone failing passwords on purpose can't keep the owner out; the per-IP limit still applies to everyone.
export const signInLocked = (byEmail: number, byIp: number, trustedDevice: boolean) => tooManyAttempts(trustedDevice ? 0 : byEmail, byIp);

// What's wrong with a new password, or null. The route and the form both ask this.
export const MIN_PASSWORD_LENGTH = 8;
export function newPasswordProblem(current: string, next: string) {
  if (next.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (next === current) return "Choose a different password from your current one.";
  return null;
}

// The pages an invited member can use; every other route's API refuses them.
// The first is where a member starts. /expenses (Spending's old address, ADR 0019) and /cashflow (ADR 0021) only
// redirect to /budget.
const MEMBER_ROUTES = ["/budget", "/dashboard", "/fitness", "/profile/journey", "/account", "/expenses", "/cashflow"];
export const MEMBER_HOME = MEMBER_ROUTES[0];
export const memberCanOpen = (pathname: string) => MEMBER_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

// Whether a link belongs in this account's view at all; it may carry a query or a section.
export const roleCanOpen = (role: string, route: string) => role !== "MEMBER" || memberCanOpen(route.split(/[?#]/)[0]);

// The page's path, which src/middleware.ts hands to app/(dashboard)/layout.tsx (a layout isn't told it otherwise).
export const PATH_HEADER = "x-sarvix-path";

// Both crons run once a day (vercel.json), and Vercel Hobby may run one up to an hour late. Over 36 hours since the
// last run, or never, means it has stopped: a missing CRON_SECRET, or a preview (Vercel runs crons on production only).
export const cronIsLate = (lastRun: string | null, now: number) => !lastRun || now - new Date(lastRun).getTime() > 36 * 3_600_000;

// ADMIN_RECOVERY_KEY must be at least this long, or /api/recover refuses everyone and /api/cron/health reports it.
export const RECOVERY_KEY_MIN = 32;
export const recoveryKeyReady = (key: string | undefined) => (key ?? "").length >= RECOVERY_KEY_MIN;

// The phone's quick-add sheet. The route opens each form on arrival; the event opens it if that page is already up.
const QUICK_ADD = [
  { label: "💸 Add Expense", route: "/budget?action=new", event: "expense:new" },
  { label: "⚡ Quick expense", route: "/budget?action=quick", event: "expense:quick" },
  { label: "⚖️ Log Weight", route: "/fitness?action=weight", event: "fitness:weight" },
  { label: "🔑 Add Vault Item", route: "/vault?action=new", event: "vault:new" },
];
export const quickAddFor = (role: string) => QUICK_ADD.filter((action) => roleCanOpen(role, action.route));
