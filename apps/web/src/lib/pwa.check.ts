// The installed app (ADR 0015): the service worker caches only fixed public files, the manifest opens the dashboard
// full-screen, and the install and update helpers decide as intended. Run: npm run check:pwa (CI runs it too).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Script } from "node:vm";
import manifest from "../app/manifest";
import { canOfferPush, isIos, isShellAsset, isStaleChunkError, PRIVATE_PREFIXES, SHELL_ASSETS, showIosHint, SW_ENABLED, swUrl } from "./pwa";

// The kill switch (scripts/sw-kill.js): always valid, so it can ship the moment it's needed. It parses, takes over at once,
// deletes every cache, unregisters itself, and does nothing else: no fetch handler, no reloads.
const kill = readFileSync(path.join(__dirname, "../../scripts/sw-kill.js"), "utf8");
assert.doesNotThrow(() => new Script(kill), "scripts/sw-kill.js parses");
assert.ok(/addEventListener\("install"[\s\S]*skipWaiting\(\)/.test(kill), "the kill switch takes over at once");
assert.ok(/caches\.delete\(/.test(kill) && /registration\.unregister\(\)/.test(kill), "the kill switch deletes the caches and unregisters");
assert.ok(!/addEventListener\("fetch"|navigate\(|reload\(|caches\.open\(/.test(kill), "the kill switch serves and stores nothing, and reloads no page");

const sw = readFileSync(path.join(__dirname, "../../public/sw.js"), "utf8");
if (!SW_ENABLED) {
  // Kill switch on: public/sw.js is exactly the kill switch, and pages register no worker (ServiceWorkerRegister).
  assert.equal(sw, kill, "SW_ENABLED is false, so public/sw.js must be a copy of scripts/sw-kill.js");
} else {
  // The service worker's cache list is exactly SHELL_ASSETS, all public, and it never stores anything else.
  const listed = [...(sw.match(/const SHELL_ASSETS = \[([\s\S]*?)\];/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(listed, SHELL_ASSETS, "public/sw.js caches exactly SHELL_ASSETS from lib/pwa.ts");
  for (const file of listed) assert.ok(isShellAsset(file), `${file} is a public file, not a page or API`);
  assert.ok(!/cache\.put|\.put\(/.test(sw), "the service worker never stores a response it fetched");
  assert.equal((sw.match(/caches\.open\(/g) ?? []).length, 1, "the cache is opened once, at install, for SHELL_ASSETS");
  assert.ok(/request\.mode === "navigate"[\s\S]*?fetch\(request\)\.catch/.test(sw), "pages always come from the network");
  assert.ok(/SKIP_WAITING/.test(sw) && !/install[\s\S]{0,200}skipWaiting\(\)\)/.test(sw), "a new release waits for the go-ahead");
  assert.ok(/CLEAR_CACHES/.test(sw), "signing out can empty the caches");
  assert.ok(PRIVATE_PREFIXES.includes("/api/") && PRIVATE_PREFIXES.includes("/vault"));
}

// The manifest: the app's name, full-screen, opening the dashboard, with the Brand Kit V3.2 icons.
const m = manifest();
assert.equal(m.name, "Sarvix Core");
assert.equal(m.short_name, "Sarvix");
assert.equal(m.start_url, "/dashboard");
assert.equal(m.display, "standalone");
assert.ok(m.icons?.some((i) => i.sizes === "192x192" && i.purpose === "any"));
assert.ok(m.icons?.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));

// Install and update helpers.
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const CHROME_IOS = IPHONE.replace("Version/18.1", "CriOS/131.0");
assert.ok(isIos(IPHONE) && isIos(IPAD, 5) && !isIos(IPAD, 0), "iPhone, and iPad (a Mac with touch)");
assert.equal(showIosHint(IPHONE, 5, false, false), true, "iPhone Safari, not installed: show the hint");
assert.equal(showIosHint(IPHONE, 5, true, false), false, "already installed");
assert.equal(showIosHint(IPHONE, 5, false, true), false, "dismissed before");
assert.equal(showIosHint(CHROME_IOS, 5, false, false), false, "Chrome on iPhone can't install");
assert.equal(showIosHint("Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile", 5, false, false), false, "Android gets the install banner instead");
assert.ok(isStaleChunkError({ name: "ChunkLoadError", message: "Loading chunk 42 failed." }));
assert.ok(isStaleChunkError(new TypeError("Failed to fetch dynamically imported module: /_next/static/chunks/x.js")));
assert.ok(!isStaleChunkError(new Error("Network error")) && !isStaleChunkError(null));
assert.equal(swUrl("7dbd036"), "/sw.js?v=7dbd036");

// Alerts: offered only where the browser has workers, push and notifications, and never while workers are switched off
// (iPhone would otherwise ask for permission first and only then say alerts are off).
const phone = { PushManager: 1, Notification: 1 }, phoneNav = { serviceWorker: 1 };
assert.equal(canOfferPush(phone, phoneNav, true), true);
assert.equal(canOfferPush(phone, phoneNav, false), false);
assert.equal(canOfferPush({ Notification: 1 }, phoneNav, true), false); // iPhone Safari before Add to Home Screen
assert.equal(canOfferPush(phone, {}, true), false);
assert.equal(canOfferPush(phone, { serviceWorker: undefined }, true), false); // a private window
console.log("pwa: all checks passed");
