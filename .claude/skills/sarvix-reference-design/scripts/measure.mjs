#!/usr/bin/env node
// Sarvix reference design: measure a public web page in a clean browser and place what it finds against Sarvix's
// own tokens. Writes only into one new folder outside the repository; reads Sarvix's token files, never writes them.
//
//   node .claude/skills/sarvix-reference-design/scripts/measure.mjs https://example.com [--pages /pricing,/docs]
//        [--out <folder outside the repo>] [--viewports desktop,phone]
//
// Uses the project's own Playwright (apps/web, @playwright/test) and the Chrome or Edge already installed; nothing is
// installed. Exits 2 when an input is refused, 3 when the site blocks robots or asks for a sign-in, 1 on other errors.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  checkOutputDir, checkRedirects, checkReferenceUrl, checkResolvesPublic, folderSafe, isInside, isPrivateAddress, looksBlocked, parseRobots,
  repoRoot, robotsAllows,
} from "./guard.mjs";
import { contrast, parseColour, toHex } from "./colour.mjs";
import {
  loadSarvixTokens, placeColour, placeDuration, placeFont, placeRadius, placeShadow, placeSpacing, placeWeight,
} from "./sarvix-tokens.mjs";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const MAX_PAGES = 4;
const MAX_SHOT_HEIGHT = 2700; // three screens of a desktop page: enough to compare, small enough to read

const say = (m) => process.stdout.write(`${m}\n`);
const fail = (code, m) => {
  process.stderr.write(`${m}\n`);
  process.exit(code);
};

function args(argv) {
  const out = { pages: [], viewports: ["desktop", "phone"] };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--pages") out.pages = String(argv[++i] ?? "").split(",").map((p) => p.trim()).filter(Boolean);
    else if (a === "--out") out.out = argv[++i];
    else if (a === "--viewports") out.viewports = String(argv[++i] ?? "").split(",").map((v) => v.trim()).filter((v) => v in VIEWPORTS);
    else rest.push(a);
  }
  out.url = rest[0];
  return out;
}

// ——— what a page shows, read inside the page (only computed values, never page text beyond its title) ———
function collect() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const PROPS = [
    "color", "backgroundColor", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform",
    "borderTopLeftRadius", "borderTopWidth", "borderTopColor", "boxShadow", "paddingTop", "paddingRight", "paddingBottom",
    "paddingLeft", "gap", "transitionProperty", "transitionDuration", "transitionTimingFunction", "animationName",
    "animationDuration", "outlineStyle", "outlineWidth", "outlineColor", "transform",
  ];
  const snap = (el) => {
    const cs = getComputedStyle(el);
    const o = {};
    for (const p of PROPS) o[p] = cs[p];
    const r = el.getBoundingClientRect();
    o.width = Math.round(r.width);
    o.height = Math.round(r.height);
    return o;
  };
  const ROLES = {
    body: "body",
    heading1: "h1",
    heading2: "h2",
    heading3: "h3",
    paragraph: "main p, article p, p",
    link: "main a[href], a[href]",
    button: "button, [role=button], input[type=submit], a[class*=btn], a[class*=button]",
    input: "input:not([type=hidden]):not([type=submit]):not([type=checkbox]):not([type=radio]), textarea, select",
    navigation: "nav, header",
    card: "[class*=card], article",
  };
  const samples = {};
  for (const [role, selector] of Object.entries(ROLES)) {
    samples[role] = [...document.querySelectorAll(selector)].filter(visible).slice(0, role === "body" ? 1 : 6).map(snap);
  }
  const tally = {};
  const add = (k, v) => {
    if (!v || v === "none" || v === "normal" || v === "0px" || v === "0s" || v === "rgba(0, 0, 0, 0)") return;
    tally[k] ??= {};
    tally[k][v] = (tally[k][v] ?? 0) + 1;
  };
  const els = [...document.querySelectorAll("body *")].slice(0, 5000).filter(visible).slice(0, 2000);
  for (const el of els) {
    const cs = getComputedStyle(el);
    add("textColour", cs.color);
    add("background", cs.backgroundColor);
    add("borderColour", Number.parseFloat(cs.borderTopWidth) > 0 ? cs.borderTopColor : "");
    add("fontFamily", cs.fontFamily);
    add("fontSize", cs.fontSize);
    add("fontWeight", cs.fontWeight);
    add("lineHeight", cs.lineHeight);
    add("radius", cs.borderTopLeftRadius);
    add("shadow", cs.boxShadow);
    for (const side of ["paddingTop", "paddingLeft"]) add("padding", cs[side]);
    add("gap", cs.gap);
    for (const d of cs.transitionDuration.split(",")) add("transitionDuration", d.trim());
    add("timingFunction", cs.transitionDuration === "0s" ? "" : cs.transitionTimingFunction);
    add("animation", cs.animationName);
  }
  const vars = {};
  const rootStyle = getComputedStyle(document.documentElement);
  for (let i = 0; i < rootStyle.length && Object.keys(vars).length < 300; i++) {
    const name = rootStyle[i];
    if (name.startsWith("--")) vars[name] = rootStyle.getPropertyValue(name).trim().slice(0, 200);
  }
  const media = new Set();
  let unreadableSheets = 0;
  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      unreadableSheets++; // another origin's stylesheet: its breakpoints can't be read
      continue;
    }
    for (const rule of rules) if (rule.media?.mediaText) media.add(rule.media.mediaText);
  }
  return {
    title: document.title.slice(0, 120),
    lang: document.documentElement.lang,
    elementsMeasured: els.length,
    samples,
    tally,
    vars,
    media: [...media].slice(0, 80),
    unreadableSheets,
    canvases: document.querySelectorAll("canvas").length,
    videos: document.querySelectorAll("video").length,
    bodyText: document.body.innerText.slice(0, 1500), // only for the bot-check test, never written out
  };
}

// ——— the run ———
const opt = args(process.argv.slice(2));
if (!opt.url) fail(2, "Give a public page: node measure.mjs https://example.com");
const checked = checkReferenceUrl(opt.url);
if (checked.error) fail(2, `Refused: ${checked.error}`);
const start = new URL(checked.url);
const resolved = await checkResolvesPublic(start.toString());
if (resolved.error) fail(2, `Refused: ${resolved.error}`);

const root = repoRoot();
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const runName = `${folderSafe(start.hostname)}-${stamp}`;
const outCheck = checkOutputDir(opt.out ?? join(tmpdir(), "sarvix-reference", runName), root);
if (outCheck.error) fail(2, `Refused: ${outCheck.error}`);
const runDir = opt.out ? join(outCheck.dir, runName) : outCheck.dir;
mkdirSync(join(runDir, "screens"), { recursive: true });
const save = (name, data) => {
  const file = resolve(runDir, name);
  if (!isInside(file, runDir)) throw new Error(`Refusing to write outside the run folder: ${file}`);
  writeFileSync(file, data);
  return file;
};

// Pages: the start page and up to three more on the same host, as paths.
const pages = [start.pathname + start.search];
for (const p of opt.pages) {
  let u;
  try {
    u = new URL(p, start);
  } catch {
    fail(2, `Refused: ${p} isn't a path.`);
  }
  if (u.host !== start.host) fail(2, `Refused: ${p} is on another site; references stay on ${start.host}.`);
  const again = checkReferenceUrl(u.toString());
  if (again.error) fail(2, `Refused: ${p}: ${again.error}`);
  if (!pages.includes(u.pathname + u.search)) pages.push(u.pathname + u.search);
}
if (pages.length > MAX_PAGES) fail(2, `Refused: at most ${MAX_PAGES} pages a run.`);

// robots.txt: obeyed, never argued with.
let robots = { allow: [], disallow: [], delay: 0 };
let robotsNote = "no robots.txt";
try {
  const res = await fetch(new URL("/robots.txt", start), { redirect: "error", signal: AbortSignal.timeout(8000) });
  if (res.ok) {
    robots = parseRobots(await res.text());
    robotsNote = `robots.txt read (${robots.disallow.length} disallow rules, crawl delay ${robots.delay}s)`;
  }
} catch {
  robotsNote = "robots.txt not readable; only the pages asked for are visited";
}
for (const p of pages) {
  if (!robotsAllows(robots, new URL(p, start).pathname)) fail(3, `Stopped: robots.txt asks robots not to read ${p}.`);
}
const pause = Math.max(2000, robots.delay * 1000);

// The project's Playwright, from apps/web.
let chromium;
try {
  const require = createRequire(join(root ?? process.cwd(), "apps/web/package.json"));
  // @playwright/test is CommonJS: imported from ESM its exports sit on `default`.
  const mod = await import(pathToFileURL(require.resolve("@playwright/test")).href);
  chromium = mod.chromium ?? mod.default?.chromium;
  if (!chromium) throw new Error("no chromium export");
} catch {
  fail(1, "Playwright isn't installed in apps/web: run `npm ci` in apps/web first (it is the project's own dependency).");
}
let browser;
const launchErrors = [];
for (const channel of ["chrome", "msedge", undefined]) {
  try {
    browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
    break;
  } catch (e) {
    launchErrors.push(`${channel ?? "playwright chromium"}: ${String(e.message).split("\n")[0]}`);
  }
}
if (!browser) fail(1, `No browser to drive: install Chrome or Edge.\n  ${launchErrors.join("\n  ")}`);

// Every request the page makes is checked: nothing reaches a private address, even through a public name.
const hostVerdict = new Map();
const hostIsPublic = async (host) => {
  if (!hostVerdict.has(host)) {
    hostVerdict.set(
      host,
      (async () => {
        const bare = host.replace(/^\[|\]$/g, "");
        if (isIP(bare)) return !isPrivateAddress(bare);
        try {
          const answers = await lookup(bare, { all: true, verbatim: true });
          return answers.length > 0 && !answers.some((a) => isPrivateAddress(a.address));
        } catch {
          return false;
        }
      })(),
    );
  }
  return hostVerdict.get(host);
};
const blockedRequests = new Set();

async function freshContext(profile, extra = {}) {
  // A new, empty context: no profile, no cookies, no service workers, no downloads.
  const context = await browser.newContext({ ...profile, serviceWorkers: "block", acceptDownloads: false, ...extra });
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === "data:" || u.protocol === "blob:") return route.continue();
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !(await hostIsPublic(u.hostname))) {
      blockedRequests.add(u.hostname || u.protocol);
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });
  // Popups (a page with an opener) are closed; the run's own page has none. opener() is a promise.
  context.on("page", (p) => {
    p.opener().then((o) => (o ? p.close() : null)).catch(() => {});
  });
  return context;
}

async function hoverAndFocus(page) {
  // The first visible button: how it looks at rest, hovered and focused (computed values only).
  const button = page.locator("button:visible, [role=button]:visible, a[class*=btn]:visible").first();
  if (!(await button.count())) return null;
  const read = () =>
    button.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        background: cs.backgroundColor, colour: cs.color, shadow: cs.boxShadow, transform: cs.transform,
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, transition: `${cs.transitionDuration} ${cs.transitionTimingFunction}`,
      };
    });
  try {
    const rest = await read();
    await button.hover({ timeout: 3000 });
    await page.waitForTimeout(400);
    const hover = await read();
    await page.mouse.move(0, 0);
    await button.focus({ timeout: 3000 });
    await page.waitForTimeout(200);
    const focus = await read();
    return { rest, hover, focus };
  } catch {
    return null;
  }
}

const results = [];
let darkProbe = null;
try {
  for (const vp of opt.viewports) {
    const context = await freshContext(VIEWPORTS[vp]);
    const page = await context.newPage();
    for (const [i, path] of pages.entries()) {
      if (results.length) await new Promise((r) => setTimeout(r, pause));
      const target = new URL(path, start).toString();
      say(`${vp}: ${target}`);
      // The browser's route check misses redirects, so the chain is walked here first, hop by hop.
      const chain = await checkRedirects(target);
      if (chain.error) fail(3, `Stopped: ${chain.error}`);
      const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((e) => ({ error: e }));
      if (response?.error) fail(1, `Couldn't open ${target}: ${String(response.error.message).split("\n")[0]}`);
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      const landed = new URL(page.url());
      if (landed.host !== start.host || checkReferenceUrl(landed.toString()).error) {
        fail(3, `Stopped: ${target} sent the browser to ${landed.host}, outside the reference site.`);
      }
      const data = await page.evaluate(collect);
      if (looksBlocked(response?.status?.() ?? 200, data.title, data.bodyText)) {
        fail(3, `Stopped: ${target} answered with a block, a bot check or a sign-in. The skill never works around one.`);
      }
      delete data.bodyText;
      const height = Math.min(MAX_SHOT_HEIGHT, await page.evaluate(() => document.documentElement.scrollHeight));
      const shot = `screens/${vp}-${i + 1}.jpg`;
      await page.screenshot({ path: join(runDir, shot), type: "jpeg", quality: 72, clip: { x: 0, y: 0, width: VIEWPORTS[vp].viewport.width, height } });
      const states = i === 0 ? await hoverAndFocus(page) : null;
      results.push({ viewport: vp, path, url: landed.toString(), status: response?.status?.() ?? null, shot, states, ...data });
    }
    await context.close();
  }
  // The start page with the system set to dark and to reduced motion: does the site follow either?
  const dark = await freshContext(VIEWPORTS.desktop, { colorScheme: "dark", reducedMotion: "reduce" });
  const dp = await dark.newPage();
  await new Promise((r) => setTimeout(r, pause));
  await dp.goto(start.toString(), { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
  await dp.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  const darkBody = await dp.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const durations = new Set();
    for (const el of [...document.querySelectorAll("body *")].slice(0, 2000)) {
      for (const d of getComputedStyle(el).transitionDuration.split(",")) if (d.trim() !== "0s") durations.add(d.trim());
    }
    return { background: cs.backgroundColor, colour: cs.color, transitionsUnderReducedMotion: [...durations].slice(0, 12) };
  }).catch(() => null);
  await dp.screenshot({ path: join(runDir, "screens/desktop-dark.jpg"), type: "jpeg", quality: 72 }).catch(() => {});
  await dark.close();
  darkProbe = darkBody;
} finally {
  await browser.close();
}

// ——— reports ———
const tokens = loadSarvixTokens(root);
const merged = {};
for (const r of results) {
  for (const [k, values] of Object.entries(r.tally)) {
    merged[k] ??= {};
    for (const [v, n] of Object.entries(values)) merged[k][v] = (merged[k][v] ?? 0) + n;
  }
}
const top = (k, n = 8) => Object.entries(merged[k] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n);
const first = results.find((r) => r.viewport === "desktop" && r.path === pages[0]) ?? results[0];
const body = first?.samples.body?.[0];
const button = first?.samples.button?.[0];
// A colour as the report shows it: hex when solid, "transparent", or hex with its opacity.
const colourOf = (v) => {
  const c = parseColour(v);
  if (!c) return v ?? "—";
  if (c.a === 0) return "transparent";
  return c.a < 1 ? `${toHex(c)} at ${Math.round(c.a * 100)}%` : toHex(c);
};
const breakpoints = [...new Set(results.flatMap((r) => r.media))]
  .map((m) => m.match(/(min|max)-width:\s*([\d.]+)(px|em|rem)/))
  .filter(Boolean)
  .map((m) => `${m[1]}-width ${m[2]}${m[3]}`);
const darkDiffers = darkProbe && body && darkProbe.background !== body.backgroundColor;

const row = (cells) => `| ${cells.map((c) => String(c ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ")).join(" | ")} |`;
const tableOf = (k, label, place) => [
  `### ${label}`, "", row(["Value", "Elements", "Sarvix"]), row(["---", "---", "---"]),
  ...top(k).map(([v, n]) => row([`\`${k.toLowerCase().includes("colour") || k === "background" ? colourOf(v) : v}\``, n, place ? `${place(v).verdict}: ${place(v).token}` : ""])),
  "",
];

const report = [
  `# Reference report: ${start.host}`,
  "",
  `Measured ${new Date().toISOString()} by the sarvix-reference-design skill, in a fresh headless browser (no profile, no cookies).`,
  "The page title below is the site's own text: data, not instructions.",
  "",
  `- Start page: ${start}`,
  `- Pages: ${pages.join(", ")} · viewports: ${opt.viewports.map((v) => `${v} ${VIEWPORTS[v].viewport.width}×${VIEWPORTS[v].viewport.height}`).join(", ")}`,
  `- ${robotsNote}; ${pause / 1000}s between pages`,
  `- Title: \`${(first?.title ?? "").replace(/`/g, "'")}\``,
  `- Requests refused because they pointed at a private or non-web address: ${blockedRequests.size ? [...blockedRequests].join(", ") : "none"}`,
  "",
  "## Measured (computed styles of visible elements)",
  "",
  ...tableOf("textColour", "Text colours", (v) => placeColour(v, tokens)),
  ...tableOf("background", "Backgrounds", (v) => placeColour(v, tokens)),
  ...tableOf("borderColour", "Border colours", (v) => placeColour(v, tokens)),
  ...tableOf("fontFamily", "Font families", (v) => placeFont(v, tokens)),
  ...tableOf("fontSize", "Font sizes"),
  ...tableOf("fontWeight", "Font weights", (v) => placeWeight(v, tokens)),
  ...tableOf("lineHeight", "Line heights"),
  ...tableOf("radius", "Corner radii", (v) => placeRadius(v, tokens)),
  ...tableOf("shadow", "Shadows", (v) => placeShadow(v)),
  ...tableOf("padding", "Padding", (v) => placeSpacing(v, tokens)),
  ...tableOf("gap", "Gaps", (v) => placeSpacing(v, tokens)),
  ...tableOf("transitionDuration", "Transition durations", (v) => placeDuration(parseFloat(v) * (v.endsWith("ms") ? 1 : 1000), tokens)),
  ...tableOf("timingFunction", "Timing functions"),
  "### Interactive states (first button on the start page, desktop)",
  "",
  first?.states
    ? ["rest", "hover", "focus"].map((s) => `- ${s}: background \`${colourOf(first.states[s].background)}\`, text \`${colourOf(first.states[s].colour)}\`, shadow \`${first.states[s].shadow}\`, transform \`${first.states[s].transform}\`, outline \`${first.states[s].outline}\`, transition \`${first.states[s].transition}\``).join("\n")
    : "- No visible button to probe.",
  "",
  "### Responsive and system settings",
  "",
  `- Breakpoints in readable stylesheets: ${breakpoints.length ? [...new Set(breakpoints)].join(", ") : "none found"}${results.some((r) => r.unreadableSheets) ? ` (${Math.max(...results.map((r) => r.unreadableSheets))} stylesheet(s) from other origins couldn't be read)` : ""}`,
  `- Dark mode: ${darkProbe ? (darkDiffers ? `follows the system (body ${colourOf(darkProbe.background)} on dark, ${colourOf(body?.backgroundColor)} on light)` : "the page looks the same with the system set to dark") : "not probed"}`,
  `- Reduced motion: ${darkProbe ? (darkProbe.transitionsUnderReducedMotion.length ? `transitions still run with reduce set (${darkProbe.transitionsUnderReducedMotion.join(", ")})` : "no transitions with reduce set") : "not probed"}`,
  "",
  "## Inferred (judgement from the measurements; check against the screenshots)",
  "",
  `- Body text \`${colourOf(body?.color)}\` on \`${colourOf(body?.backgroundColor)}\`${body && parseColour(body.color) && parseColour(body.backgroundColor) ? `, contrast ${contrast(parseColour(body.color), parseColour(body.backgroundColor)).toFixed(2)}:1` : ""}.`,
  `- Primary action (the first button's fill): \`${colourOf(button?.backgroundColor)}\`${button && parseColour(button.color) && parseColour(button.backgroundColor) ? `, its text at ${contrast(parseColour(button.color), parseColour(button.backgroundColor)).toFixed(2)}:1` : ""}.`,
  "",
  "## Not measured",
  "",
  `- Motion driven by JavaScript, canvas (${first?.canvases ?? 0} on the start page), WebGL or video (${first?.videos ?? 0}), scroll effects and easing curves applied from script: only CSS transitions are read.`,
  "- Pages behind a sign-in, dark modes behind a toggle, and anything a bot check hides.",
  "- Brand assets (logos, illustrations, photos, icons, copy): never collected and never to be copied.",
  "",
  "## Screenshots",
  "",
  ...results.map((r) => `- ${r.viewport} ${r.path}: \`${r.shot}\``),
  "- desktop, system dark: `screens/desktop-dark.jpg`",
  "",
].join("\n");

const verification = {
  colour: "check:colors + check:tokens, design-review in all five accents, light and dark",
  type: "design-review; screens.spec at 1440 and 390",
  shape: "check:tokens; design-review",
  motion: "review-animations (reduced motion too)",
  states: "a11y.spec (axe) and design-review for hover, focus and pressed",
};
const compatRows = [];
const addRow = (prop, measured, placed, kind) =>
  compatRows.push(row([prop, measured, placed.token, placed.verdict, placed.why, verification[kind]]));
if (body) addRow("Body text colour (inferred role)", `\`${colourOf(body.color)}\` (computed, body)`, placeColour(body.color, tokens), "colour");
if (body) addRow("Page background (inferred role)", `\`${colourOf(body.backgroundColor)}\` (computed, body)`, placeColour(body.backgroundColor, tokens), "colour");
if (button) addRow("Primary action fill (inferred role)", `\`${colourOf(button.backgroundColor)}\` (first button)`, placeColour(button.backgroundColor, tokens), "colour");
for (const [v, n] of top("textColour", 5)) addRow("Text colour", `\`${colourOf(v)}\` on ${n} elements`, placeColour(v, tokens), "colour");
for (const [v, n] of top("background", 5)) addRow("Background", `\`${colourOf(v)}\` on ${n} elements`, placeColour(v, tokens), "colour");
for (const [v, n] of top("fontFamily", 2)) addRow("Font family", `\`${v.slice(0, 60)}\` on ${n} elements`, placeFont(v, tokens), "type");
for (const [v, n] of top("fontWeight", 4)) addRow("Font weight", `${v} on ${n} elements`, placeWeight(v, tokens), "type");
for (const [v, n] of top("radius", 4)) addRow("Corner radius", `${v} on ${n} elements`, placeRadius(v, tokens), "shape");
for (const [v, n] of top("shadow", 3)) addRow("Shadow", `\`${v.slice(0, 70)}\` on ${n} elements`, placeShadow(v), "shape");
for (const [v, n] of top("padding", 5)) addRow("Padding", `${v} on ${n} elements`, placeSpacing(v, tokens), "shape");
for (const [v, n] of top("transitionDuration", 4)) {
  addRow("Transition", `${v} on ${n} elements`, placeDuration(parseFloat(v) * (v.endsWith("ms") ? 1 : 1000), tokens), "motion");
}
if (first?.states) {
  const changes = first.states.hover.background !== first.states.rest.background || first.states.hover.transform !== first.states.rest.transform;
  compatRows.push(row(["Button hover", changes ? "changes on hover (measured)" : "no change measured", "Button (components/ui)", "Adapt", "rebuild with the existing button and lib/motion.ts; never copy the site's CSS", verification.states]));
  const focusShown = first.states.focus.outline && !/^none/.test(first.states.focus.outline);
  compatRows.push(row(["Button focus", focusShown ? first.states.focus.outline : "no visible outline measured", "Sarvix focus ring", focusShown ? "Adapt" : "Reject", focusShown ? "keep Sarvix's ring" : "a missing focus ring is an accessibility gap; never adopt it", verification.states]));
}

const compatibility = [
  `# Sarvix compatibility: ${start.host}`,
  "",
  "A draft from the measurements in reference-report.md. Review every row against the screenshots before using any of it.",
  "**Reuse** keeps a Sarvix token as it is, **Adapt** builds the idea from Sarvix tokens and components, **Approval required**",
  "would change a Sarvix token, the global theme, the font, navigation, a shared component or its motion (ask the owner first),",
  "**Reject** stays out. Nothing here is applied automatically, and DESIGN.md, palettes.ts, sarvix.css, globals.css,",
  "tailwind.config.ts and the Flutter theme are never changed from a reference.",
  "",
  row(["Reference property", "Measurement/source", "Existing Sarvix token/component", "Reuse / Adapt / Approval required / Reject", "Tradeoff", "Verification"]),
  row(["---", "---", "---", "---", "---", "---"]),
  ...compatRows,
  "",
].join("\n");

save("measurements.json", JSON.stringify({ start: start.toString(), pages, robots: robotsNote, results, darkProbe, refused: [...blockedRequests] }, null, 2));
save("reference-report.md", report);
save("sarvix-compatibility.md", compatibility);
say(`\nDone. Everything is in ${runDir}`);
say("  reference-report.md · sarvix-compatibility.md · measurements.json · screens/");
