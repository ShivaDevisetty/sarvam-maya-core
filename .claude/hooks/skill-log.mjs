#!/usr/bin/env node
// Logs every skill run, from two hooks (.claude/settings.json): PostToolUse on the Skill tool (Claude invokes a skill)
// and UserPromptExpansion (the user types /name, which skips the Skill tool). Both fire when the skill's instructions
// load, before any reviewing, so this runs review-log.mjs --started (the files changed since the last record) and
// reminds Claude to record the findings when the skill is done; only that finished record satisfies the review gates.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { appendSkillRun, git, ROOT, setCurrentSession } from "../scripts/registry.mjs";

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const typed = input.hook_event_name === "UserPromptExpansion";
  // The Skill tool's input names the skill in `skill` (its arguments are in `args`).
  const skill = typed ? input.command_name : input.tool_input?.skill;
  if (!skill || typeof skill !== "string" || skill === "route") process.exit(0); // /route only previews
  // The proof a skill ran: only this hook writes the skill-run log (the agent is denied Edit/Write on it), and a review
  // record counts as "skill" only if its skill appears here in the same session (registry.mjs, countsForGate).
  setCurrentSession(input.session_id);
  appendSkillRun({ skill, session: input.session_id ?? null, date: new Date().toISOString(), trigger: typed ? "typed" : "tool", branch: git("rev-parse", "--abbrev-ref", "HEAD") });
  const out = execFileSync(process.execPath, [path.join(ROOT, ".claude/scripts/review-log.mjs"), "--skill", skill, "--started", "--trigger", typed ? "typed" : "tool"],
    { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const note = `${out}. When ${skill} is done, record the result: node .claude/scripts/review-log.mjs --skill ${skill} --files <reviewed paths or globs> --findings <n> --worst <none|low|medium|high|critical> --resolved <yes|no> (or --skip "<reason>" if the user waives it).`;
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext: note } }));
} catch {
  process.exit(0); // logging must never stop a skill from running
}
