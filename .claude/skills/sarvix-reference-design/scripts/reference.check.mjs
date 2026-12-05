// npm run check:reference (from apps/web; also in check:all): the sarvix-reference-design skill's safety checks and
// its placing of measured values against Sarvix's tokens. No browser and no network: the checks are pure functions.
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  checkOutputDir, checkRedirects, checkReferenceUrl, checkResolvesPublic, folderSafe, isPrivateAddress, looksBlocked,
  parseRobots, repoRoot, robotsAllows,
} from "./guard.mjs";
import { contrast, deltaE, parseColour, toHex } from "./colour.mjs";
import {
  loadSarvixTokens, placeColour, placeDuration, placeFont, placeRadius, placeShadow, placeSpacing, placeWeight,
} from "./sarvix-tokens.mjs";

let checks = 0;
const pending = [];
const check = (name, fn) => {
  const failed = (e) => {
    console.error(`✗ ${name}\n  ${e.message}`);
    process.exitCode = 1;
  };
  try {
    const result = fn();
    if (result instanceof Promise) pending.push(result.then(() => checks++, failed));
    else checks++;
  } catch (e) {
    failed(e);
  }
};
const refused = (raw) => Boolean(checkReferenceUrl(raw).error);

// ——— addresses ———
check("public pages pass, normalised and without their fragment", () => {
  assert.equal(checkReferenceUrl("https://example.com/pricing#top").url, "https://example.com/pricing");
  assert.equal(checkReferenceUrl("http://www.gov.uk/").url, "http://www.gov.uk/");
});
check("local, private and odd IPv4 forms are refused", () => {
  for (const u of [
    "http://localhost/", "http://LOCALHOST:3000/", "http://app.localhost/", "http://127.0.0.1/", "http://10.1.2.3/",
    "http://172.16.0.1/", "http://172.31.255.255/", "http://192.168.1.1/", "http://169.254.169.254/latest/meta-data",
    "http://100.64.0.1/", "http://0.0.0.0/", "http://2130706433/", "http://0x7f.0.0.1/", "http://017700000001/",
    "http://printer.local/", "http://intranet/", "http://db.internal/", "http://metadata.google.internal/",
  ]) assert.ok(refused(u), u);
});
check("private IPv6 is refused", () => {
  for (const u of ["http://[::1]/", "http://[fd00::1]/", "http://[fe80::1]/", "http://[::ffff:127.0.0.1]/"]) assert.ok(refused(u), u);
  assert.ok(isPrivateAddress("fc00::1"));
  assert.ok(!isPrivateAddress("2606:4700::1111"));
});
check("public IPs pass; 172.15 and 172.32 aren't private", () => {
  assert.ok(!refused("http://93.184.216.34/"));
  assert.ok(!isPrivateAddress("172.15.0.1"));
  assert.ok(!isPrivateAddress("172.32.0.1"));
});
check("credentials and secret-looking query values are refused", () => {
  for (const u of [
    "https://user:pass@example.com/", "https://user@example.com/", "https://example.com/?token=abc",
    "https://example.com/?api_key=1", "https://example.com/download?X-Amz-Signature=x", "https://example.com/?session=1",
    "https://example.com/callback?code=123", "https://example.com/?Password=1",
  ]) assert.ok(refused(u), u);
  assert.ok(!refused("https://example.com/?page=2&q=cards"));
});
check("other schemes and the project's own sites are refused", () => {
  for (const u of ["file:///C:/Windows/win.ini", "ftp://example.com/", "javascript:alert(1)", "data:text/html,hi", "not a url"]) {
    assert.ok(refused(u), u);
  }
  assert.ok(refused("https://sarvam-maya-core.vercel.app/dashboard"));
  assert.ok(refused("https://sarvam-maya-core-dev.vercel.app/"));
  assert.ok(!refused("https://vercel.com/"));
});

// ——— names that resolve inside ———
check("a public name that resolves to a private address is refused", async () => {
  const fake = (answers) => async () => answers;
  assert.ok((await checkResolvesPublic("https://rebind.example/", fake([{ address: "10.0.0.5" }]))).error);
  assert.ok((await checkResolvesPublic("https://mixed.example/", fake([{ address: "93.184.216.34" }, { address: "127.0.0.1" }]))).error);
  assert.ok((await checkResolvesPublic("https://ok.example/", fake([{ address: "93.184.216.34" }]))).ok);
  assert.ok((await checkResolvesPublic("https://none.example/", async () => { throw new Error("ENOTFOUND"); })).error);
});

// ——— redirects, hop by hop ———
check("a redirect chain is walked and refused when it leaves the site or turns private", async () => {
  const site = (routes) => async (url) => {
    const to = routes[url];
    return { status: to ? 302 : 200, headers: { get: (n) => (n === "location" ? to ?? null : null) } };
  };
  const pub = async () => [{ address: "93.184.216.34" }];
  const ok = await checkRedirects("https://ref.example/a", { fetchImpl: site({ "https://ref.example/a": "/b" }), resolver: pub });
  assert.equal(ok.url, "https://ref.example/b");
  const toPrivate = await checkRedirects("https://ref.example/", { fetchImpl: site({ "https://ref.example/": "http://192.168.0.1/" }), resolver: pub });
  assert.ok(toPrivate.error);
  const toOther = await checkRedirects("https://ref.example/", { fetchImpl: site({ "https://ref.example/": "https://other.example/" }), resolver: pub });
  assert.ok(toOther.error);
  const toSecret = await checkRedirects("https://ref.example/", { fetchImpl: site({ "https://ref.example/": "/x?token=1" }), resolver: pub });
  assert.ok(toSecret.error);
  const rebind = await checkRedirects("https://ref.example/", { fetchImpl: site({ "https://ref.example/": "/next" }), resolver: async () => [{ address: "10.0.0.1" }] });
  assert.ok(rebind.error, "a hop that resolves private is refused");
  const loop = await checkRedirects("https://ref.example/", { fetchImpl: site({ "https://ref.example/": "/" }), resolver: pub, maxHops: 3 });
  assert.ok(loop.error, "endless redirects stop");
});
check("run folders are named safely from the host", () => {
  assert.equal(folderSafe("example.com"), "example.com");
  assert.equal(folderSafe("[2606:4700::1111]"), "_2606_4700__1111_");
});

// ——— where output goes ———
check("output inside the repository is refused; outside is allowed", () => {
  const root = repoRoot();
  assert.ok(root, "the repository root is found");
  assert.ok(checkOutputDir(join(root, "design-system"), root).error);
  assert.ok(checkOutputDir(join(root, "apps", "web", "public", "x"), root).error);
  assert.ok(checkOutputDir(root, root).error);
  assert.ok(checkOutputDir(join(root, "..", `${root.split(/[\\/]/).pop()}-sibling`, "out"), root).dir, "a sibling folder is outside");
  assert.ok(checkOutputDir(join(tmpdir(), "sarvix-reference", "x"), root).dir);
  assert.ok(checkOutputDir(join(root, "apps", "..", "..", "elsewhere"), root).dir, ".. that leaves the repo is outside");
  assert.ok(checkOutputDir(join(root, "apps", "..", "docs"), root).error, ".. that stays inside is inside");
});

// ——— robots.txt and blocks ———
check("robots.txt rules for every robot are obeyed", () => {
  const rules = parseRobots("User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.pdf$\nCrawl-delay: 3\n");
  assert.equal(rules.delay, 3);
  assert.ok(robotsAllows(rules, "/"));
  assert.ok(!robotsAllows(rules, "/private/x"));
  assert.ok(robotsAllows(rules, "/private/ok/page"));
  assert.ok(!robotsAllows(rules, "/files/a.pdf"));
  assert.ok(robotsAllows(rules, "/files/a.pdf?x"));
  assert.ok(!robotsAllows(parseRobots("User-agent: *\nDisallow: /\n"), "/anything"));
  assert.ok(robotsAllows(parseRobots(""), "/anything"));
});
check("blocks, bot checks and sign-in walls stop the run", () => {
  assert.ok(looksBlocked(403, "", ""));
  assert.ok(looksBlocked(429, "", ""));
  assert.ok(looksBlocked(200, "Just a moment...", ""));
  assert.ok(looksBlocked(200, "", "Please verify you are human"));
  assert.ok(!looksBlocked(200, "Pricing", "Plans for every team"));
});

// ——— colours ———
check("colours parse from computed styles and hex", () => {
  assert.deepEqual(parseColour("rgb(234, 95, 48)"), { r: 234, g: 95, b: 48, a: 1 });
  assert.deepEqual(parseColour("rgba(0, 0, 0, 0.5)"), { r: 0, g: 0, b: 0, a: 0.5 });
  assert.deepEqual(parseColour("rgb(0 0 0 / 8%)"), { r: 0, g: 0, b: 0, a: 0.08 });
  assert.equal(toHex(parseColour("#ea5f30")), "#EA5F30");
  assert.equal(toHex(parseColour("#abc")), "#AABBCC");
  assert.equal(parseColour("color(display-p3 1 0 0)"), null);
  assert.equal(Math.round(deltaE(parseColour("#ffffff"), parseColour("#ffffff"))), 0);
  assert.ok(deltaE(parseColour("#000000"), parseColour("#ffffff")) > 90);
  assert.equal(Math.round(contrast(parseColour("#000"), parseColour("#fff"))), 21);
});

// ——— against Sarvix's own tokens (read from the repository, not copied) ———
const tokens = loadSarvixTokens(repoRoot());
check("Sarvix's tokens are read from its files", () => {
  assert.equal(tokens.colours["accent (Teal)"], "#067F7B"); // Pearl Aurora, ADR 0029
  assert.equal(Object.keys(tokens.colours).filter((k) => k.startsWith("accent (")).length, 5);
  assert.ok(tokens.colours["--surface"], "--surface is read from globals.css");
  assert.equal(tokens.radii["rounded-card (--radius-card)"], 22, "sarvix.css's card radius wins over globals.css");
  assert.equal(tokens.radii["rounded-chip"], 16);
});
check("colours: the same is Reuse, near is Adapt, far is Approval required", () => {
  assert.equal(placeColour("rgb(6, 127, 123)", tokens).verdict, "Reuse");
  assert.equal(placeColour("rgb(10, 130, 126)", tokens).verdict, "Reuse", "ΔE 1 is the same colour to the eye");
  assert.equal(placeColour("rgb(30, 110, 140)", tokens).verdict, "Adapt");
  assert.equal(placeColour("rgb(200, 255, 0)", tokens).verdict, "Approval required");
  assert.equal(placeColour("rgba(0, 0, 0, 0)", tokens).verdict, "Reject");
  assert.equal(placeColour("rgb(0, 0, 0)", tokens).verdict, "Adapt", "black text becomes Sarvix's own text grey");
  assert.equal(placeColour("rgb(26, 115, 232)", tokens).token, "accent (Blue)", "a link blue points at the Blue accent");
  assert.equal(placeColour("rgb(0, 0, 238)", tokens).verdict, "Approval required", "but adopting a new hue is the owner's call");
  assert.equal(placeColour("rgb(0, 255, 0)", tokens).verdict, "Approval required", "a saturated hue never maps onto a pale token");
});
check("type: Metropolis only, never above semibold", () => {
  assert.equal(placeFont('Metropolis, "Segoe UI", sans-serif', tokens).verdict, "Reuse");
  assert.equal(placeFont('"Inter", sans-serif', tokens).verdict, "Adapt");
  assert.match(placeFont("Inter", tokens).why, /approval required/);
  assert.equal(placeWeight("700", tokens).verdict, "Adapt");
  assert.equal(placeWeight("600", tokens).verdict, "Reuse");
});
check("shape, spacing, depth and motion", () => {
  assert.equal(placeRadius("22px", tokens).verdict, "Reuse");
  assert.equal(placeRadius("9999px", tokens).token, "rounded-full");
  assert.equal(placeRadius("4px", tokens).verdict, "Reuse");
  assert.equal(placeRadius("40px", tokens).verdict, "Adapt");
  assert.equal(placeSpacing("16px", tokens).verdict, "Reuse");
  assert.equal(placeSpacing("18px", tokens).verdict, "Adapt");
  assert.equal(placeShadow("none").verdict, "Reuse");
  assert.equal(placeShadow("rgba(0, 0, 0, 0.2) 0px 10px 30px 0px").verdict, "Adapt");
  assert.equal(placeDuration(200, tokens).verdict, "Adapt");
  assert.equal(placeDuration(600, tokens).verdict, "Reject");
  assert.equal(placeDuration(0, tokens).verdict, "Reuse");
});

// The async check above settles before the process ends; report once everything has run.
await Promise.all(pending);
if (!process.exitCode) console.log(`reference: ${checks} checks passed`);
