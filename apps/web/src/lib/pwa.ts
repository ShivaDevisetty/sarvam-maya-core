// The installed app (PWA, ADR 0015): what the browser can do and what to offer. No "@/" imports: pwa.check.ts runs
// under plain ts-node.

// The service-worker kill switch (docs/deploy.md): false stops pages registering a worker and removes any they have.
// Set it together with copying scripts/sw-kill.js over public/sw.js; check:pwa refuses one without the other.
export const SW_ENABLED = true;

// Whether this browser can take alerts here: it has workers, push and notifications, and the site's workers are on.
// With the kill switch off there's no worker to hold a subscription, so there's nothing to ask permission for.
export function canOfferPush(win: object, nav: { serviceWorker?: unknown }, swEnabled = SW_ENABLED) {
  return swEnabled && !!nav.serviceWorker && "PushManager" in win && "Notification" in win;
}

// This build's id, so each release registers a new service worker (/sw.js?v=...) and open apps can offer a refresh.
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "dev"; // package.json, through next.config.js
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || "dev";
export const swUrl = (build = BUILD_ID) => `/sw.js?v=${encodeURIComponent(build)}`;

// iPhone and iPad Safari (iPadOS reports a Mac, but with touch), where installing is "Share > Add to Home Screen".
export function isIos(userAgent: string, maxTouchPoints = 0) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

// Opened from the home screen rather than a browser tab.
export function isStandalone(win: { matchMedia?: (q: string) => { matches: boolean }; navigator?: object }) {
  return !!win.matchMedia?.("(display-mode: standalone)").matches || (win.navigator as { standalone?: boolean } | undefined)?.standalone === true;
}

// The one-time "Add to Home Screen" hint: iPhone Safari, not installed yet, not dismissed. Other iPhone browsers (Chrome,
// Firefox) can't install, so they don't get it.
export function showIosHint(userAgent: string, maxTouchPoints: number, standalone: boolean, dismissed: boolean) {
  return !standalone && !dismissed && isIos(userAgent, maxTouchPoints) && !/CriOS|FxiOS|EdgiOS/.test(userAgent);
}

// localStorage keys for the dismissed install offers (per device; nothing private).
export const INSTALL_DISMISSED = "sarvix.install.dismissed";
export const IOS_HINT_DISMISSED = "sarvix.install.iosHint";

// A script chunk from an older release failed to load: the app was updated while this tab was open.
export function isStaleChunkError(error: unknown) {
  const e = error as { name?: string; message?: string } | null;
  return !!e && (e.name === "ChunkLoadError" || /Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed/.test(e.message ?? ""));
}

// Which requests the service worker may answer from its cache: only these fixed public files, and only offline. Pages,
// API data and anything signed-in always go to the network (check:pwa holds public/sw.js to this list).
export const SHELL_ASSETS = [
  "/offline.html",
  "/offline.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-384.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];
export const PRIVATE_PREFIXES = ["/api/", "/vault", "/expenses", "/banking", "/budget", "/files", "/dashboard", "/account", "/settings", "/notes", "/identity", "/profile", "/fitness", "/trips", "/calendar", "/tasks", "/deadlines"];
export const isShellAsset = (path: string) => SHELL_ASSETS.includes(path) && !PRIVATE_PREFIXES.some((p) => path.startsWith(p));
