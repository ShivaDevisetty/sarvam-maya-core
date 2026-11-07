#!/usr/bin/env node
// Records a review in .claude/review-log/<branch>.jsonl (committed, so CI can read it):
//   node .claude/scripts/review-log.mjs --skill design-review --files "apps/web/src/components/journey/**,apps/web/src/app/globals.css" --findings 6 --resolved no
//   node .claude/scripts/review-log.mjs --skill design-review --files <...> --skip "the user waived it: copy change only"
//   node .claude/scripts/review-log.mjs --skill break-ui --started [--trigger tool|typed]   (the Skill hook, skill-log.mjs)
// --files takes paths or globs, comma-separated; each changed or tracked file they match is stored with its git blob
// hash, so the record covers exactly that content. A --started record (files default to those changed since the last
// record) only notes that a skill began: the review gates still need the finished record with --findings.
import path from "node:path";
import { appendRecord, blobHash, changedFiles, changedSinceLastRecord, git, glob } from "./registry.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith("--") ? [...pairs, [a.slice(2), all[i + 1]?.startsWith("--") ? "" : all[i + 1] ?? ""]] : pairs), []));
const fail = (message) => { console.error(`review-log: ${message}`); process.exit(1); };
const started = "started" in args;

if (!args.skill) fail("--skill is required");
if (!started && !args.files) fail("--files is required");
if (!started && !args.skip && (args.findings === undefined || !/^\d+$/.test(args.findings))) fail("--findings must be a whole number (or use --skip \"reason\")");
if (!started && !args.skip && !["yes", "no"].includes(args.resolved)) fail("--resolved must be yes or no");

let files;
if (args.files) {
  const candidates = [...new Set([...git("ls-files").split("\n"), ...changedFiles(null)])].filter(Boolean);
  const patterns = args.files.split(",").map((p) => p.trim().replaceAll("\\", "/")).filter(Boolean);
  files = candidates.filter((f) => patterns.some((p) => f === p || f.startsWith(p.replace(/\/?$/, "/")) || glob(p).test(f)));
  if (!files.length) fail(`no files match ${patterns.join(", ")}`);
} else {
  files = changedSinceLastRecord();
}

const record = {
  skill: args.skill,
  date: new Date().toISOString(),
  branch: git("rev-parse", "--abbrev-ref", "HEAD"),
  commit: git("rev-parse", "--short", "HEAD"),
  files: files.map((f) => ({ path: f, hash: blobHash(f) })),
  ...(started ? { status: "started", trigger: args.trigger || "tool" }
    : args.skip ? { skip: args.skip } : { findings: Number(args.findings), resolved: args.resolved === "yes" }),
};
const log = appendRecord(record);
console.log(`Recorded ${args.skill}${started ? " (started)" : ""} for ${files.length} file${files.length === 1 ? "" : "s"} in ${path.relative(process.cwd(), log)}`);
