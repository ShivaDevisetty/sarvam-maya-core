// Shared by the skill router (.claude/hooks/route.mjs, /route), the review gate (.claude/hooks/review-gate.mjs) and
// CI's check (scripts/check-reviews.mjs): which skills fit which files and prompts (.claude/skills-registry.json), and
// which changed files still lack a review record (.claude/review-log/*.jsonl). A record lists each file with its git
// blob hash, so it covers exactly the content that was reviewed: change the file and it needs a new record.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const LOG_DIR = path.join(ROOT, ".claude", "review-log");
// Every skill run, as the Skill hook saw it (skill-log.mjs): { skill, session, date, trigger, branch }. Committed, so CI
// can check that a record marked "skill" had its skill run. .session (gitignored) is this session's id, from the hooks.
export const RUNS_DIR = path.join(ROOT, ".claude", "skill-runs");
const SESSION_FILE = path.join(RUNS_DIR, ".session");
export const registry = JSON.parse(readFileSync(path.join(ROOT, ".claude", "skills-registry.json"), "utf8"));

export const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const tryGit = (...args) => { try { return git(...args); } catch { return ""; } };

// * matches within one folder, ** across folders; everything else is literal.
export function glob(pattern) {
  const re = pattern.split(/(\*\*\/|\*\*|\*)/).map((part) =>
    part === "**/" ? "(?:.*/)?" : part === "**" ? ".*" : part === "*" ? "[^/]*" : part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("");
  return new RegExp(`^${re}$`);
}
const ignored = (file) => (registry.ignore ?? []).some((p) => glob(p).test(file));

// `ignore` (checks, docs) only exempts files from the groups that need a review; prose still matches .md files.
export const groupsForFile = (file) => registry.groups.filter((g) => !(g.required && ignored(file)) && (g.paths ?? []).some((p) => glob(p).test(file)));
export const groupsForPrompt = (prompt) => registry.groups.filter((g) => g.prompt && new RegExp(g.prompt, "i").test(prompt));
export const conflictsForPrompt = (prompt) => (registry.conflicts ?? []).filter((c) => new RegExp(c.prompt, "i").test(prompt));

// Files changed and still present: committed since `base` (when given) plus everything uncommitted, untracked included.
export function changedFiles(base) {
  const committed = base ? tryGit("diff", "--name-only", `${base}...HEAD`).split("\n") : [];
  const uncommitted = tryGit("status", "--porcelain", "--untracked-files=all").split("\n").filter(Boolean)
    .map((line) => line.slice(3).split(" -> ").pop().replace(/^"|"$/g, ""));
  return [...new Set([...committed, ...uncommitted])].filter((f) => f && existsSync(path.join(ROOT, f)));
}

// The upstream point this branch hasn't pushed past (origin/main), or null when there is none.
export const pushedBase = () => tryGit("merge-base", "HEAD", "origin/main") || null;

export const blobHash = (file) => tryGit("hash-object", "--", file);

export function records() {
  if (!existsSync(LOG_DIR)) return [];
  return readdirSync(LOG_DIR).filter((f) => f.endsWith(".jsonl")).flatMap((f) =>
    readFileSync(path.join(LOG_DIR, f), "utf8").split("\n").filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } }));
}

// Appends a record to .claude/review-log/<branch>.jsonl and returns the log's path.
export function appendRecord(record) {
  mkdirSync(LOG_DIR, { recursive: true });
  const log = path.join(LOG_DIR, `${record.branch.replace(/[^\w.-]+/g, "-")}.jsonl`);
  appendFileSync(log, JSON.stringify(record) + "\n");
  return log;
}

const readJsonl = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".jsonl")).flatMap((f) =>
  readFileSync(path.join(dir, f), "utf8").split("\n").filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } })) : []);
export const skillRuns = () => readJsonl(RUNS_DIR);
export function appendSkillRun(run) {
  mkdirSync(RUNS_DIR, { recursive: true });
  appendFileSync(path.join(RUNS_DIR, `${run.branch.replace(/[^\w.-]+/g, "-")}.jsonl`), JSON.stringify(run) + "\n");
}
export const currentSession = () => { try { return readFileSync(SESSION_FILE, "utf8").trim() || null; } catch { return null; } };
export function setCurrentSession(id) {
  if (typeof id !== "string" || !/^[\w-]{8,100}$/.test(id)) return;
  mkdirSync(RUNS_DIR, { recursive: true });
  writeFileSync(SESSION_FILE, id);
}

// Whether a finished record counts for the review gates: the user's waiver (skip), or a review the skill really ran
// for: method "skill" with the skill-run log showing that skill in the record's session. Records from before runs
// carried a session count when they were marked "skill" from the hook's started records (legacy). Manual never counts.
export function countsForGate(r, runs = skillRuns()) {
  if (r.skip) return true;
  if (r.method !== "skill") return false;
  if (r.session) return runs.some((x) => x.skill === r.skill && x.session === r.session);
  return r.legacy === true;
}

// Manual records (reviewed by hand, the skill not run) covering these files' current content: shown, never counted.
export function manualFor(files, all = records()) {
  const current = new Set(files.map((f) => `${f}@${blobHash(f)}`));
  return all.filter((r) => r.status !== "started" && !r.skip && r.method !== "skill" && (r.files ?? []).some((f) => current.has(`${f.path}@${f.hash}`)));
}

// Changed files (uncommitted or unpushed) whose current content no record mentions yet.
export function changedSinceLastRecord(all = records()) {
  const seen = new Set(all.flatMap((r) => (r.files ?? []).map((f) => `${f.path}@${f.hash}`)));
  return changedFiles(pushedBase()).filter((f) => !f.startsWith(".claude/review-log/") && !seen.has(`${f}@${blobHash(f)}`));
}

// Reviews that a hook logged as started (status "started") for files that still have no finished record.
export function unfinished(missing, all = records()) {
  const open = new Set(missing.map((m) => m.file));
  return [...new Set(all.filter((r) => r.status === "started" && (r.files ?? []).some((f) => open.has(f.path))).map((r) => r.skill))];
}

// Changed files in a group that needs review, with no finished record from one of its `required` skills (or a skip)
// for their current content. A "started" record (logged by the Skill hook) doesn't count, nor does a manual one.
export function unreviewed(files, all = records()) {
  const runs = skillRuns();
  const done = all.filter((r) => r.status !== "started" && countsForGate(r, runs));
  const out = [];
  for (const file of files) {
    const needs = groupsForFile(file).filter((g) => g.required?.length);
    if (!needs.length) continue;
    const hash = blobHash(file);
    for (const g of needs) {
      const ok = done.some((r) => (r.skip || g.required.includes(r.skill)) && (r.files ?? []).some((f) => f.path === file && f.hash === hash));
      if (!ok) out.push({ file, group: g });
    }
  }
  return out;
}

export const SEVERITIES = ["none", "low", "medium", "high", "critical"];
const rank = (s) => SEVERITIES.indexOf(s);

// Files whose current content has an open serious finding: per skill, the latest finished record covering the
// file's current content is unresolved with `worst` medium or above. A record with findings but no `worst` (written
// before severities were recorded) counts as serious until it's recorded again with one.
export function openSerious(files, all = records()) {
  const out = [];
  for (const file of files) {
    const hash = blobHash(file);
    const latest = new Map();
    for (const r of all) {
      if (r.status === "started" || !(r.files ?? []).some((f) => f.path === file && f.hash === hash)) continue;
      if (!latest.has(r.skill) || r.date > latest.get(r.skill).date) latest.set(r.skill, r);
    }
    for (const r of latest.values()) {
      if (r.skip) continue; // the latest word is a waiver or an accepted risk (its reason is in the job summary)
      const worst = r.worst ?? (r.findings ? "unknown" : "none");
      if (!r.resolved && (worst === "unknown" || rank(worst) >= rank("medium"))) out.push({ file, skill: r.skill, worst, findings: r.findings, date: r.date });
    }
  }
  return out;
}

// What fits this prompt and these files: the groups, their skills, and any conflict that needs the user's call.
export function route(prompt, files) {
  const byId = new Map();
  for (const g of groupsForPrompt(prompt)) byId.set(g.id, { group: g, why: new Set(["prompt"]) });
  for (const file of files) for (const g of groupsForFile(file)) {
    const hit = byId.get(g.id) ?? { group: g, why: new Set() };
    hit.why.add(file);
    byId.set(g.id, hit);
  }
  return { hits: [...byId.values()], conflicts: conflictsForPrompt(prompt) };
}

export function table(hits) {
  const rows = hits.map(({ group, why }) => {
    const files = [...why].filter((w) => w !== "prompt");
    const reason = [why.has("prompt") ? "the prompt" : "", files.length ? `${files.length} changed file${files.length === 1 ? "" : "s"} (${files.slice(0, 2).join(", ")}${files.length > 2 ? ", …" : ""})` : ""].filter(Boolean).join(" and ");
    return `| ${group.label} | ${group.skills.map((s) => `\`${s}\``).join(", ")} | ${group.required ? "yes" : "no"} | ${reason} |`;
  });
  return ["| Group | Skills | Review record needed | Matched by |", "|---|---|---|---|", ...rows].join("\n");
}
