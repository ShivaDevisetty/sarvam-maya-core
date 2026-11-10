import { BUILD_ID, isStaleChunkError, isStandalone } from "@/lib/pwa";

// Sends a browser error to the built-in error log (POST /api/errors, lib/errorLog.ts), at most five per page load and
// never the same one twice. The server scrubs what it keeps; this only avoids sending noise.
const seen = new Set<string>();
const MAX_PER_PAGE = 5;

export function reportError(kind: "boundary" | "window" | "promise", error: unknown) {
  try {
    if (isStaleChunkError(error)) return; // a release replaced this page: the update prompt handles it
    const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : "Non-error thrown");
    if (/ResizeObserver loop/.test(e.message)) return; // the browser's own harmless warning
    const key = `${kind}:${e.name}:${e.message}`;
    if (seen.has(key) || seen.size >= MAX_PER_PAGE) return;
    seen.add(key);
    const body = JSON.stringify({ kind, name: e.name, message: e.message, stack: String(e.stack ?? "").slice(0, 2000), route: window.location.pathname, release: BUILD_ID, standalone: isStandalone(window) });
    void fetch("/api/errors", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  } catch {
    // Reporting must never become a second error.
  }
}
