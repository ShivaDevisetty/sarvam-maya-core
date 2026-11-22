// Safety checks for the Sarvix reference-design skill, kept free of the browser so reference.check.mjs can test them.
// A reference is a public web page somebody chose to learn from: never a private address, never a link that carries
// a secret, never our own deployments, and its output never lands in this repository.
import { lookup } from "node:dns/promises";
import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";

// Query names that usually carry a secret (a sign-in link, a signed download, an API key).
const SECRET_PARAM = /^(token|access[_-]?token|id[_-]?token|auth|authorization|key|api[_-]?key|apikey|secret|password|passwd|pwd|sig|signature|session|sid|code|otp|jwt|x-amz-[a-z-]+|x-goog-[a-z-]+|expires)$/i;

// Hostnames that are never public.
const PRIVATE_NAME = /(^localhost$)|(\.localhost$)|(\.local$)|(\.internal$)|(\.intranet$)|(\.lan$)|(\.home\.arpa$)|(^metadata\.google\.internal$)/i;

// This project's own sites: they need a sign-in, and their pages are users' data, not a reference.
const OWN_SITE = /(^|\.)sarvam-maya-core[a-z0-9-]*\.vercel\.app$/i;

/** True for an IPv4 or IPv6 address that isn't on the public internet. */
export function isPrivateAddress(address) {
  const kind = isIP(address);
  if (kind === 4) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || a >= 224
    );
  }
  if (kind === 6) {
    const v = address.toLowerCase();
    if (v === "::" || v === "::1") return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    // The URL parser writes an IPv4-mapped address in hex (::ffff:7f00:1 for 127.0.0.1).
    const hex = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const [hi, lo] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
      return isPrivateAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v); // unique local, link local, multicast
  }
  return false;
}

/**
 * Checks a reference address before anything is fetched. Returns { url } (normalised) or { error } in plain words.
 * The WHATWG parser turns 2130706433, 0x7f.1 and similar into dotted IPv4 first, so those are caught too.
 */
export function checkReferenceUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    return { error: "That isn't a web address." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { error: "Only http and https pages can be references." };
  if (url.username || url.password) return { error: "The address carries a user name or password: give the plain public page." };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host) return { error: "The address has no host." };
  if (isIP(host) ? isPrivateAddress(host) : PRIVATE_NAME.test(host)) return { error: "That address is local or private, not a public site." };
  if (!isIP(host) && !host.includes(".")) return { error: "That host has no domain, so it's probably on a private network." };
  if (OWN_SITE.test(host)) return { error: "That's one of Sarvix Core's own sites. A reference is someone else's public page." };
  for (const name of url.searchParams.keys()) {
    if (SECRET_PARAM.test(name)) return { error: `The address carries "${name}", which usually holds a secret: give the page without it.` };
  }
  url.hash = "";
  return { url: url.toString() };
}

/** Resolves the host and refuses it when any of its addresses is private (a public name pointing inside). */
export async function checkResolvesPublic(urlString, resolver = lookup) {
  const host = new URL(urlString).hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return isPrivateAddress(host) ? { error: "That address is private." } : { ok: true };
  let answers;
  try {
    answers = await resolver(host, { all: true, verbatim: true });
  } catch {
    return { error: `${host} doesn't resolve.` };
  }
  if (!answers.length) return { error: `${host} doesn't resolve.` };
  const inside = answers.find((a) => isPrivateAddress(a.address));
  return inside ? { error: `${host} points at a private address (${inside.address}).` } : { ok: true };
}

/**
 * Follows a page's redirects one hop at a time, without loading anything, and refuses the chain if a hop leaves the
 * reference's host, isn't a public address or carries a secret. Playwright's route handler only sees the first URL
 * of a redirect chain, so each top-level page is checked this way before the browser opens it.
 */
export async function checkRedirects(urlString, { fetchImpl = fetch, resolver = lookup, maxHops = 5 } = {}) {
  const host = new URL(urlString).host;
  let current = urlString;
  for (let hop = 0; hop <= maxHops; hop++) {
    let res;
    try {
      res = await fetchImpl(current, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(10000) });
    } catch {
      return { error: `${current} couldn't be reached.` };
    }
    const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!location) return { url: current };
    const next = new URL(location, current).toString();
    const checked = checkReferenceUrl(next);
    if (checked.error) return { error: `${current} redirects to a refused address: ${checked.error}` };
    if (new URL(checked.url).host !== host) return { error: `${current} redirects to ${new URL(checked.url).host}, outside the reference site.` };
    const resolved = await checkResolvesPublic(checked.url, resolver);
    if (resolved.error) return { error: `${current} redirects to ${resolved.error}` };
    current = checked.url;
  }
  return { error: `${urlString} redirects more than ${maxHops} times.` };
}

/** A folder-safe name for a host (IPv6 brackets and colons aren't allowed in Windows folder names). */
export const folderSafe = (host) => host.replace(/[^a-z0-9.-]/gi, "_");

/** The repository this skill lives in: the nearest folder above it with a .git. */
export function repoRoot(from = dirname(fileURLToPath(import.meta.url))) {
  let dir = resolve(from);
  for (;;) {
    if (existsSync(join(dir, ".git"))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

const real = (p) => {
  // The deepest part that exists, resolved through links, plus the rest as written.
  let head = resolve(p);
  const tail = [];
  while (!existsSync(head)) {
    const up = dirname(head);
    if (up === head) break;
    tail.unshift(head.slice(up.length).replace(/^[\\/]/, ""));
    head = up;
  }
  return join(realpathSync.native ? realpathSync.native(head) : realpathSync(head), ...tail);
};

/** True when `child` is `parent` or inside it (case-insensitive on Windows). */
export function isInside(child, parent) {
  const rel = relative(real(parent), real(child));
  const fold = process.platform === "win32" ? (s) => s.toLowerCase() : (s) => s;
  return rel === "" || (!fold(rel).startsWith("..") && !isAbsolute(rel) && !fold(rel).startsWith(`..${sep}`));
}

/** Refuses an output folder inside the repository; reference material stays out of git. */
export function checkOutputDir(dir, root = repoRoot()) {
  if (!dir) return { error: "No output folder." };
  const abs = resolve(dir);
  if (root && isInside(abs, root)) return { error: `The output folder ${abs} is inside the repository; keep reference material outside it.` };
  return { dir: abs };
}

/** The rules of a robots.txt that apply to every robot (`User-agent: *`). */
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const field = m[1].toLowerCase(), value = m[2].trim();
    if (field === "user-agent") {
      if (!lastWasAgent) groups.push((current = { agents: [], allow: [], disallow: [], delay: 0 }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow" && value) current.allow.push(value);
    if (field === "disallow" && value) current.disallow.push(value);
    if (field === "crawl-delay") current.delay = Math.min(30, Number(value) || 0);
  }
  const star = groups.filter((g) => g.agents.includes("*"));
  return {
    allow: star.flatMap((g) => g.allow),
    disallow: star.flatMap((g) => g.disallow),
    delay: Math.max(0, ...star.map((g) => g.delay)),
  };
}

const ruleMatches = (rule, path) => {
  const pattern = rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$");
  return new RegExp(`^${pattern}`).test(path);
};

/** Whether robots.txt lets a robot read `path`; the longest matching rule wins, Allow on a tie. */
export function robotsAllows(rules, path) {
  let best = { length: -1, allow: true };
  for (const [list, allow] of [[rules.disallow, false], [rules.allow, true]]) {
    for (const rule of list) {
      if (ruleMatches(rule, path) && (rule.length > best.length || (rule.length === best.length && allow))) {
        best = { length: rule.length, allow };
      }
    }
  }
  return best.allow;
}

/** A page that answered with a bot check, a block or a sign-in wall: the skill stops there, it never works around one. */
export function looksBlocked(status, title, bodyText) {
  if (status === 401 || status === 403 || status === 407 || status === 429) return true;
  return /just a moment|attention required|access denied|are you a robot|verify you are human|captcha|unusual traffic/i.test(
    `${title} ${String(bodyText).slice(0, 2000)}`,
  );
}
