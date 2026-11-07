#!/usr/bin/env node
// CI's review gate: fails when a UI, module/API or migration file changed between <base> and HEAD has no review record
// for its content in .claude/review-log/ (see .claude/skills-registry.json and .claude/scripts/review-log.mjs).
// Records are written by whoever ran the review, so this proves a review was recorded, not how good it was.
//   node scripts/check-reviews.mjs <base-sha>
import { appendFileSync } from "node:fs";
import { blobHash, changedFiles, git, records, unreviewed } from "../.claude/scripts/registry.mjs";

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
if (missing.length) {
  console.error(`✗ ${missing.length} changed file${missing.length === 1 ? " has" : "s have"} no review record since ${base.slice(0, 7)}:`);
  for (const { file, group } of missing) console.error(`  ${file} (${group.label}: one of ${group.required.join(", ")})`);
  console.error("Record reviews with node .claude/scripts/review-log.mjs and commit .claude/review-log/.");
  process.exit(1);
}
console.log(`reviews checked: ${files.length} changed file${files.length === 1 ? "" : "s"} since ${base.slice(0, 7)}, all reviewed where needed`);
