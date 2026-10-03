// Whole-app UI and performance check in headless Chrome (Chrome DevTools Protocol, the same engine the Chrome
// DevTools MCP drives). Run: npm run audit:ui   (also runs from the git pre-push hook, see scripts/pre-push.sh)
//
// Checks every page (never the Vault) at 1440px and 375px against the UI UX Pro Max checklist:
//   FAIL: console errors, sideways scrolling on a phone, controls without a name, images without alt text,
//         a page slower than PERF_FAIL (largest paint or load).
//   WARN: tap targets under 24px, text under 10px, emoji icons, slow-ish pages (PERF_WARN), heavy JavaScript.
// Signs in with AUDIT_EMAIL / AUDIT_PASSWORD (environment or app/.env; use a dev account, never printed).
// Skips (exit 0) when the app isn't running or Chrome / credentials are missing, so it never blocks for setup.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.AUDIT_URL || "http://localhost:3000";
const PAGES = ["/dashboard", "/calendar", "/tasks", "/notes", "/files", "/files?cat=PHOTO", "/files?records=My%20IDs", "/identity", "/fitness", "/habits", "/trips", "/expenses", "/banking", "/contacts", "/settings?section=credits", "/settings?section=account", "/settings?section=preferences", "/settings?section=security", "/settings?section=data"];
const PERF_WARN = 2500, PERF_FAIL = 6000; // ms, largest contentful paint or load event, on this machine
const JS_WARN = 1.5 * 1024 * 1024; // bytes of JavaScript per page (compressed transfer)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const skip = (why) => { console.log(`ui-audit: skipped (${why})`); process.exit(0); };

// ---- settings ----
const envFile = new URL("../.env", import.meta.url);
const fromEnvFile = (key) => { try { return readFileSync(envFile, "utf8").match(new RegExp(`^${key}=["']?([^"'\\r\\n]*)`, "m"))?.[1]; } catch { return undefined; } };
const email = process.env.AUDIT_EMAIL || fromEnvFile("AUDIT_EMAIL");
const password = process.env.AUDIT_PASSWORD || fromEnvFile("AUDIT_PASSWORD");
if (!email || !password) skip("set AUDIT_EMAIL and AUDIT_PASSWORD in app/.env (a dev account)");
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
if (!chrome) skip("Chrome not found; set CHROME_PATH");
try { await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(4000) }); } catch { skip(`app not reachable at ${BASE}`); }

// ---- sign in through NextAuth's normal credentials flow ----
const csrf = await fetch(`${BASE}/api/auth/csrf`);
const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { csrfToken } = await csrf.json();
const login = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: csrfCookie }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
const session = login.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => /session-token=/.test(c));
if (!session) { console.error("ui-audit: FAIL sign-in (check AUDIT_EMAIL / AUDIT_PASSWORD)"); process.exit(1); }
const [cookieName, cookieValue] = [session.slice(0, session.indexOf("=")), session.slice(session.indexOf("=") + 1)];

// ---- Chrome ----
const port = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), "ui-audit-"));
const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(300); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
if (!target) { proc.kill(); skip("Chrome did not start"); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); let errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0].slice(0, 160));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 160));
};
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
await send("Network.setCookie", { name: cookieName, value: cookieValue, domain: new URL(BASE).hostname, path: "/", httpOnly: true });

// In the page: the checklist, plus timing from the Performance API.
const AUDIT = `(async () => {
  const lcp = await new Promise((done) => { let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) v = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); setTimeout(() => done(v), 50); });
  const nav = performance.getEntriesByType("navigation")[0];
  const js = performance.getEntriesByType("resource").filter((r) => r.initiatorType === "script" || r.name.endsWith(".js")).reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0);
  const main = document.querySelector("main") || document.body;
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05; };
  const name = (el) => (el.getAttribute("aria-label") || el.getAttribute("title") || (el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby"))?.textContent) || el.innerText || el.querySelector("img[alt]")?.alt || "").trim();
  const desc = (el) => el.tagName.toLowerCase() + ' "' + (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "").trim().slice(0, 30) + '"';
  const controls = [...main.querySelectorAll("button, a[href], [role=button], [role=tab], input:not([type=hidden]), select, textarea")].filter(visible);
  const unlabeled = controls.filter((el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? el.type !== "file" && !(el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("title") || el.closest("label")) : !name(el)).map(desc);
  const small = controls.filter((el) => { if (el.type === "checkbox" || el.type === "radio" || el.closest("p, li, td, .leaflet-control-attribution") || (el.tagName === "INPUT" && el.closest("label"))) return false; const r = el.getBoundingClientRect(); const pad = el.classList.contains("hit") ? 12 : 0; return Math.min(r.width, r.height) + pad < 24; }).map(desc);
  const noAlt = [...main.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).map((i) => i.src.slice(-50));
  const tiny = [...main.querySelectorAll("*")].filter((el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 10).map((el) => el.textContent.trim().slice(0, 20));
  const emoji = controls.filter((el) => /\\p{Extended_Pictographic}/u.test(el.innerText || "")).map(desc);
  return { overflow: document.documentElement.scrollWidth - innerWidth, unlabeled, small, noAlt, tiny, emoji, lcp: Math.round(lcp), load: Math.round(nav ? nav.loadEventEnd - nav.startTime : 0), js };
})()`;

const fails = [], warns = [], perf = [];
for (const [label, width, height, mobile] of [["desktop", 1440, 900, false], ["phone", 375, 812, true]]) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  for (const page of PAGES) {
    errors = [];
    await send("Network.clearBrowserCache");
    await send("Page.navigate", { url: BASE + page });
    await sleep(3500);
    const r = await evaluate(AUDIT);
    const where = `${label.padEnd(7)} ${page}`;
    if (!r) { fails.push(`${where}: page did not load`); continue; }
    const uniq = (a) => [...new Set(a)];
    if (errors.length) fails.push(`${where}: console errors: ${uniq(errors).slice(0, 3).join(" | ")}`);
    if (mobile && r.overflow > 0) fails.push(`${where}: scrolls sideways by ${r.overflow}px`);
    if (r.unlabeled.length) fails.push(`${where}: controls without a name: ${uniq(r.unlabeled).slice(0, 4).join(", ")}`);
    if (r.noAlt.length) fails.push(`${where}: images without alt: ${uniq(r.noAlt).slice(0, 3).join(", ")}`);
    if (mobile && r.small.length) warns.push(`${where}: ${r.small.length} tap target(s) under 24px: ${uniq(r.small).slice(0, 3).join(", ")}`);
    if (r.tiny.length) warns.push(`${where}: ${r.tiny.length} text item(s) under 10px`);
    if (r.emoji.length) warns.push(`${where}: emoji used as icons: ${uniq(r.emoji).slice(0, 3).join(", ")}`);
    if (!mobile) {
      const slowest = Math.max(r.lcp, r.load);
      perf.push({ page, lcp: r.lcp, load: r.load, js: r.js });
      if (slowest > PERF_FAIL) fails.push(`${where}: too slow (${slowest} ms, limit ${PERF_FAIL})`);
      else if (slowest > PERF_WARN) warns.push(`${where}: slow-ish (${slowest} ms)`);
      if (r.js > JS_WARN) warns.push(`${where}: ${(r.js / 1048576).toFixed(1)} MB of JavaScript`);
    }
  }
}
ws.close(); proc.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}

console.log("\nPerformance (desktop, cold cache)");
console.log("page".padEnd(30) + "LCP ms".padStart(8) + "load ms".padStart(9) + "JS KB".padStart(8));
for (const p of perf) console.log(p.page.padEnd(30) + String(p.lcp).padStart(8) + String(p.load).padStart(9) + String(Math.round(p.js / 1024)).padStart(8));
if (warns.length) { console.log(`\n${warns.length} warning(s)`); for (const w of warns) console.log(`  WARN ${w}`); }
if (fails.length) { console.log(`\n${fails.length} failure(s)`); for (const f of fails) console.log(`  FAIL ${f}`); console.log("\nFix these, or push with --no-verify to skip once."); process.exit(1); }
console.log(`\nui-audit: passed (${PAGES.length} pages x 2 sizes)`);
process.exit(0);
