// npm run check:deps (in CI's checks): fails when a production dependency has a high or critical advisory that isn't
// on the reviewed allowlist (audit-allowlist.json: the advisory, why it can't be exploited here, and a date to look
// again). An entry past its date counts as unreviewed. Moderate and low advisories are listed but don't fail.
// Needs the npm registry; if npm audit can't answer, the check fails rather than passing blind.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Every advisory behind each vulnerable package, with its GHSA id when npm gives one.
export function advisories(report) {
  const out = [];
  for (const [pkg, v] of Object.entries(report.vulnerabilities ?? {})) {
    for (const via of v.via ?? []) {
      if (typeof via !== "object") continue; // a package name: the advisory is listed under that package
      const id = via.url?.match(/GHSA-[\w-]+/)?.[0] ?? `npm-${via.source}`;
      out.push({ pkg, id, severity: via.severity ?? v.severity, title: via.title ?? "", url: via.url ?? "" });
    }
  }
  return out;
}

// Advisories that fail the check: high or critical, not allowed, or allowed but past the review date.
export function blocking(found, allowlist, today = new Date().toISOString().slice(0, 10)) {
  const allowed = new Map((allowlist ?? []).map((a) => [a.id, a]));
  return found.filter((f) => ["high", "critical"].includes(f.severity))
    .filter((f) => { const a = allowed.get(f.id); return !a || !a.reason || !a.until || a.until < today; });
}

function main() {
  let raw;
  try {
    raw = execSync("npm audit --omit=dev --json", { cwd: WEB, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); // a fixed command, no input
  } catch (e) {
    raw = e.stdout; // npm audit exits 1 when it finds anything; the report is still on stdout
  }
  let report;
  try { report = JSON.parse(raw); } catch { console.error("✗ npm audit gave no report (is the registry reachable?)"); process.exit(1); }
  if (report.error) { console.error(`✗ npm audit failed: ${report.error.summary ?? JSON.stringify(report.error)}`); process.exit(1); }

  const allowlist = JSON.parse(readFileSync(path.join(WEB, "audit-allowlist.json"), "utf8")).advisories;
  const found = advisories(report);
  const bad = blocking(found, allowlist);
  for (const f of found) console.log(`${bad.includes(f) ? "✗" : "·"} ${f.severity.padEnd(8)} ${f.pkg} ${f.id} ${f.title}`);
  const stale = (allowlist ?? []).filter((a) => !found.some((f) => f.id === a.id));
  for (const a of stale) console.log(`::notice::${a.id} is on the allowlist but no longer reported; remove it from audit-allowlist.json`);
  if (bad.length) {
    console.error(`\n✗ ${bad.length} high or critical advisory(ies) not reviewed. Fix the dependency, or add each to audit-allowlist.json with why it can't be exploited here and a date to look again.`);
    process.exit(1);
  }
  console.log(`dependencies checked: ${found.length} advisory(ies) in production dependencies, none high or critical unreviewed`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
