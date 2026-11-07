#!/usr/bin/env node
// CI's review gate: fails when a UI, module/API or migration file changed between <base> and HEAD has no review record
// for its content in .claude/review-log/ (see .claude/skills-registry.json and .claude/scripts/review-log.mjs), or when
// the latest review of a changed file left a finding of medium or worse unresolved.
// A record counts only if it's the user's waiver, or method "skill" with the Skill hook's run log showing that skill in
// the record's session (registry.mjs, countsForGate). Manual records (reviewed by hand) are listed but don't count.
// This proves the skill ran and its result was recorded, not how good the review was.
//   node scripts/check-reviews.mjs <base-sha>
import { appendFileSync } from "node:fs";
import { blobHash, changedFiles, git, manualFor, openSerious, records, unreviewed } from "../.claude/scripts/registry.mjs";

let base = process.argv[2] ?? "";
if (!base || /^0+$/.test(base)) base = (() => { try { return git("merge-base", "HEAD", "origin/main"); } catch { return ""; } })();
if (!base) { console.error("check-reviews: no base commit to compare with"); process.exit(1); }
try { git("cat-file", "-e", `${base}^{commit}`); } catch { console.error(`check-reviews: ${base} isn't in this checkout (fetch more history)`); process.exit(1); }

const files = changedFiles(base);
const missing = unreviewed(files);

// Every waived review that covers a changed file, in the log and on the run's summary page (GITHUB_STEP_SUMMARY).
const current = new Set(files.map((f) => `${f}@${blobHash(f)}`));
const skips = records().filter((r) => r.skip && (r.files ?? []).some((f) => current.has(`${f.path}@${f.hash}`)));
if (skips.length) {
  const rows = skips.map((r) => `| ${r.skill} | ${r.skip.replaceAll("|", "\\|")} | ${r.files.filter((f) => current.has(`${f.path}@${f.hash}`)).map((f) => `\`${f.path}\``).join(", ")} | ${r.date.slice(0, 10)} |`);
  const summary = ["### Waived reviews", "", "| Skill | Reason | Files | Date |", "|---|---|---|---|", ...rows, ""].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
}
// Reviews done by hand (the skill not run): on the summary page, but they don't satisfy the gate.
const manual = manualFor(files);
if (manual.length) {
  const rows = manual.map((r) => `| ${r.skill} | ${r.files.filter((f) => current.has(`${f.path}@${f.hash}`)).map((f) => `\`${f.path}\``).join(", ")} | ${r.date.slice(0, 10)} | ${(r.note ?? "").replaceAll("|", "\\|").slice(0, 120)} |`);
  const summary = ["### Manual reviews (not counted)", "", "| Skill | Files | Date | Note |", "|---|---|---|---|", ...rows, ""].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
}
// A file being released whose latest review left a Medium-or-worse finding unresolved.
const serious = openSerious(files);
if (missing.length || serious.length) {
  if (missing.length) {
    console.error(`✗ ${missing.length} changed file${missing.length === 1 ? " has" : "s have"} no counted review since ${base.slice(0, 7)} (a skill run and recorded, or a waiver; manual records don't count):`);
    for (const { file, group } of missing) console.error(`  ${file} (${group.label}: one of ${group.required.join(", ")})`);
  }
  if (serious.length) {
    console.error(`✗ ${serious.length} unresolved finding${serious.length === 1 ? "" : "s"} of medium or worse in files being released:`);
    for (const s of serious) console.error(`  ${s.file}: ${s.skill} on ${s.date.slice(0, 10)}, worst ${s.worst === "unknown" ? "not recorded (record it again with --worst)" : s.worst}`);
  }
  console.error("Record reviews with node .claude/scripts/review-log.mjs (--worst, --resolved yes once fixed) and commit .claude/review-log/.");
  process.exit(1);
}
console.log(`reviews checked: ${files.length} changed file${files.length === 1 ? "" : "s"} since ${base.slice(0, 7)}, all reviewed where needed`);
