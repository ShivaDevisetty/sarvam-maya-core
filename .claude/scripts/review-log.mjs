#!/usr/bin/env node
// Records a review in .claude/review-log/<branch>.jsonl (committed, so CI can read it):
//   node .claude/scripts/review-log.mjs --skill design-review --files "apps/web/src/components/journey/**,apps/web/src/app/globals.css" --findings 6 --worst medium --resolved no
//   node .claude/scripts/review-log.mjs --skill design-review --files <...> --skip "the user waived it: copy change only"
//   node .claude/scripts/review-log.mjs --skill break-ui --started [--trigger tool|typed]   (the Skill hook, skill-log.mjs)
//   node .claude/scripts/review-log.mjs --skill security-review --at 8f37594 --files <...> --findings 1 --worst medium --resolved yes --note "M1: ..."
// --at records the files as they were at that commit (a review found after the fact); --note says what was found.
// --files takes paths or globs, comma-separated; each changed or tracked file they match is stored with its git blob
// hash, so the record covers exactly that content. A --started record (files default to those changed since the last
// record) only notes that a skill began: the review gates still need the finished record with --findings.
import path from "node:path";
import { appendRecord, blobHash, changedFiles, changedSinceLastRecord, currentSession, git, glob, SEVERITIES, skillRuns } from "./registry.mjs";
// The record's method is set here, never by the caller: "skill" when the Skill hook logged this skill running in this
// session (.claude/skill-runs/), else "manual" (reviewed by hand). Only "skill" records and waivers (--skip) satisfy the
// review gates for UI, module/API and migration changes; manual ones are shown in the job summary.

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith("--") ? [...pairs, [a.slice(2), all[i + 1]?.startsWith("--") ? "" : all[i + 1] ?? ""]] : pairs), []));
const fail = (message) => { console.error(`review-log: ${message}`); process.exit(1); };
const started = "started" in args;

if (!args.skill) fail("--skill is required");
if (!started && !args.files) fail("--files is required");
if (!started && !args.skip && (args.findings === undefined || !/^\d+$/.test(args.findings))) fail("--findings must be a whole number (or use --skip \"reason\")");
if (!started && !args.skip && !["yes", "no"].includes(args.resolved)) fail("--resolved must be yes or no");
// The worst finding's severity: none, low, medium, high or critical (break-ui: Broken = high, Ugly and Fragile = low).
// PROD's Guard refuses to release a file whose latest record is unresolved at medium or above.
const worst = args.worst || (Number(args.findings) === 0 ? "none" : "");
if (!started && !args.skip && !SEVERITIES.includes(worst)) fail(`--worst must be one of ${SEVERITIES.join(", ")} when there are findings`);

let files;
const at = args.at || null;
if (at && !args.files) fail("--at needs --files");
if (args.files) {
  const candidates = at ? git("ls-tree", "-r", "--name-only", at).split("\n").filter(Boolean)
    : [...new Set([...git("ls-files").split("\n"), ...changedFiles(null)])].filter(Boolean);
  const patterns = args.files.split(",").map((p) => p.trim().replaceAll("\\", "/")).filter(Boolean);
  files = candidates.filter((f) => patterns.some((p) => f === p || f.startsWith(p.replace(/\/?$/, "/")) || glob(p).test(f)));
  if (!files.length) fail(`no files match ${patterns.join(", ")}`);
} else {
  files = changedSinceLastRecord();
}

const session = currentSession();
const ran = !!session && skillRuns().some((r) => r.skill === args.skill && r.session === session);
const method = started || (!args.skip && ran) ? "skill" : "manual";

const record = {
  skill: args.skill,
  method,
  ...(session ? { session } : {}),
  date: new Date().toISOString(),
  branch: git("rev-parse", "--abbrev-ref", "HEAD"),
  commit: at ? git("rev-parse", "--short", at) : git("rev-parse", "--short", "HEAD"),
  ...(at ? { at: true } : {}),
  files: files.map((f) => ({ path: f, hash: at ? git("rev-parse", `${at}:${f}`) : blobHash(f) })),
  ...(args.note ? { note: args.note } : {}),
  ...(started ? { status: "started", trigger: args.trigger || "tool" }
    : args.skip ? { skip: args.skip } : { findings: Number(args.findings), worst, resolved: args.resolved === "yes" }),
};
const log = appendRecord(record);
console.log(`Recorded ${args.skill}${started ? " (started)" : ` (${method})`} for ${files.length} file${files.length === 1 ? "" : "s"} in ${path.relative(process.cwd(), log)}`);
if (!started && !args.skip && method === "manual") {
  console.log(`Note: ${args.skill} wasn't run as a skill in this session, so this record is manual: it's shown in the job summary but doesn't satisfy the review gate for UI, module/API or migration files. Run the skill, then record again.`);
}
