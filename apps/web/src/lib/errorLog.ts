// The built-in error log (Settings > System Telemetry): what's kept from an error, and how much may be written. No
// "@/" imports: errorLog.check.ts runs under plain ts-node. Nothing here may keep amounts, secrets or personal data,
// so every value is reduced on the server, whatever the browser sent.
import { createHash, createHmac } from "node:crypto";

export const ERROR_LOG_DAYS = 30; // the daily cron deletes groups not seen for this long
export const MAX_REPORT_BYTES = 8 * 1024;
export const PER_IP_NEW_GROUPS = 20; // new error groups one address may start in RATE_WINDOW_MS
export const RATE_WINDOW_MS = 10 * 60_000;
export const GLOBAL_NEW_GROUPS_PER_HOUR = 300;
export const MAX_GROUPS = 2000; // the whole log, so steady abuse can't fill Neon's free storage (about 1 MB at most)
export const REPEAT_QUIET_MS = 10_000; // the same error again within this is ignored, not counted
export const KINDS = ["boundary", "window", "promise", "render", "route", "action", "middleware"] as const;
export type ErrorKind = (typeof KINDS)[number];

// The message's first line only (Prisma puts its arguments, amounts included, on the lines after), with emails, quoted
// text, long tokens and every digit replaced, cut to 300 characters.
export function scrubMessage(raw: unknown) {
  return String(raw ?? "")
    .split(/\r?\n/)[0]
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .replace(/https?:\/\/[^\s?#"']+[^\s"']*/g, (url) => url.split(/[?#]/)[0])
    .replace(/(["'`])(?:(?!\1).)*\1/g, "$1…$1")
    .replace(/[A-Za-z0-9+/_=-]{24,}/g, "[token]")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

// The path alone: no query or fragment, and any segment that holds a digit or looks like an id becomes ":id".
export function scrubRoute(raw: unknown) {
  const path = String(raw ?? "").split(/[?#]/)[0];
  if (!path.startsWith("/")) return null;
  return path.split("/").map((s) => (/\d/.test(s) || /^[a-z0-9_-]{12,}$/i.test(s) ? ":id" : s)).join("/").slice(0, 200);
}

// Where the error was thrown: the first stack line naming a file, as file:line, with query strings and digits in the
// file name (build hashes) dropped.
export function topFrame(stack: unknown) {
  for (const line of String(stack ?? "").split(/\r?\n/).slice(0, 12)) {
    const m = line.match(/\(?((?:https?:\/\/[^/\s]+)?\/[^\s():]+):(\d+)(?::\d+)?\)?/);
    if (m) return `${m[1].replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "").replace(/[0-9a-f]{8,}/gi, "#")}:${m[2]}`.slice(0, 200);
  }
  return null;
}

// "iPhone Safari", "Android Chrome", "Windows Edge": never the full user agent.
export function platformOf(userAgent: unknown, standalone = false) {
  const ua = String(userAgent ?? "");
  const device = /iPhone|iPod/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Other";
  return `${device} ${browser}${standalone ? " (installed)" : ""}`;
}

export const fingerprintOf = (parts: (string | null | undefined)[]) => createHash("sha256").update(parts.map((p) => p ?? "").join("\u0000")).digest("hex").slice(0, 32);

// The address, unrecoverable without the app's secret: only for counting how many groups one address starts.
export const ipHashOf = (ip: string | null, secret: string) => (ip && secret ? createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32) : null);

export type ErrorEntry = { source: "client" | "server"; kind: ErrorKind; name: string; message: string; route: string | null; frame: string | null; platform: string | null; role: string | null; release: string | null; fingerprint: string };

// A browser's report, checked and reduced. Members' messages are dropped: their errors keep only the type and place.
export function entryFromReport(body: unknown, ctx: { role: string | null; userAgent: string | null }): ErrorEntry | string {
  if (!body || typeof body !== "object") return "Expected a JSON object";
  const b = body as Record<string, unknown>;
  if (!KINDS.includes(b.kind as ErrorKind) || !["boundary", "window", "promise"].includes(String(b.kind))) return "Unknown kind";
  const name = String(b.name ?? "Error").replace(/[^\w$.]/g, "").slice(0, 60) || "Error";
  const message = ctx.role === "MEMBER" ? "" : scrubMessage(b.message);
  const route = scrubRoute(b.route);
  const frame = topFrame(b.stack);
  const release = typeof b.release === "string" ? b.release.replace(/[^\w.-]/g, "").slice(0, 20) || null : null;
  const entry = { source: "client" as const, kind: b.kind as ErrorKind, name, message, route, frame, platform: platformOf(ctx.userAgent, b.standalone === true), role: ctx.role, release };
  return { ...entry, fingerprint: fingerprintOf(["client", entry.kind, name, message, route, frame]) };
}

// A server error from instrumentation.ts (onRequestError). No session is read there, so no role.
export function entryFromServerError(err: { name?: string; message?: string; stack?: string; digest?: string }, path: string, routeType: string, release: string | null): ErrorEntry {
  const kind: ErrorKind = (["render", "route", "action", "middleware"] as const).find((k) => k === routeType) ?? "render";
  const name = String(err.name ?? "Error").replace(/[^\w$.]/g, "").slice(0, 60) || "Error";
  const message = scrubMessage(err.message);
  const route = scrubRoute(path);
  const frame = topFrame(err.stack);
  return { source: "server", kind, name, message, route, frame, platform: null, role: null, release, fingerprint: fingerprintOf(["server", kind, name, message, route, frame]) };
}
