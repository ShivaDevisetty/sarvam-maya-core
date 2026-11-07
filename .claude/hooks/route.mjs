#!/usr/bin/env node
// Skill router. As a UserPromptSubmit hook (.claude/settings.json) it reads the prompt from stdin, matches it and the
// uncommitted files against .claude/skills-registry.json, and adds the fitting skills to Claude's context. When two or
// more groups match, or a listed conflict does, it tells Claude to show the table and ask before starting (a hook can't
// wait for an answer itself); the same set of groups is asked about once per session. Silent when nothing matches.
// With --preview "<prompt>" (the /route skill) it prints the table instead.
import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { changedFiles, route, setCurrentSession, table } from "../scripts/registry.mjs";

const RECORD = "node .claude/scripts/review-log.mjs --skill <name> --files <paths> --findings <n> --worst <none|low|medium|high|critical> --resolved <yes|no>";

function describe(prompt, files) {
  const { hits, conflicts } = route(prompt, files);
  const ask = hits.length >= 2 || conflicts.length > 0;
  return { hits, conflicts, ask, signature: [...hits.map((h) => h.group.id), ...conflicts.map((c) => c.prompt)].sort().join(",") };
}

if (process.argv[2] === "--preview") {
  const prompt = process.argv.slice(3).join(" ");
  const files = changedFiles(null);
  const { hits, conflicts, ask } = describe(prompt, files);
  if (!hits.length && !conflicts.length) { console.log("No skills match this prompt or the uncommitted files."); process.exit(0); }
  if (hits.length) console.log(table(hits));
  for (const c of conflicts) console.log(`\nConflict: ${c.message}`);
  console.log(`\n${ask ? "Two or more groups (or a conflict) match: the router would ask before starting." : "One group matches: the router would just suggest these skills."}`);
  console.log(`Uncommitted files considered: ${files.length}. Record a review with: ${RECORD}`);
  process.exit(0);
}

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  setCurrentSession(input.session_id); // review-log.mjs stamps records with it (registry.mjs)
  // A subagent's report arrives as a prompt too; it's not a new request, so the router stays out of it.
  if (/<agent-message\b|\[Subagent hand-back\]/.test(input.prompt ?? "")) process.exit(0);
  const { hits, conflicts, ask, signature } = describe(input.prompt ?? "", changedFiles(null));
  if (!hits.length && !conflicts.length) process.exit(0);

  // Ask about a given set of groups once per session, so later prompts in the same work don't stop again.
  const state = path.join(os.tmpdir(), `claude-route-${String(input.session_id ?? "none").replace(/[^\w-]/g, "")}.json`);
  let asked = [];
  try { asked = JSON.parse(readFileSync(state, "utf8")); } catch { /* first prompt of the session */ }
  const askNow = ask && !asked.includes(signature);
  if (askNow) writeFileSync(state, JSON.stringify([...asked, signature]));

  const lines = [`Skill router (.claude/skills-registry.json) matched:`, ...(hits.length ? [table(hits)] : [])];
  for (const c of conflicts) lines.push(`Conflict: ${c.message}`);
  lines.push(askNow
    ? "Before starting any work, show the user this table and ask (AskUserQuestion) which of these skills to run; wait for the answer."
    : "Use the matched skills where they fit this request, without being asked.");
  if (hits.some((h) => h.group.required)) lines.push(`Groups marked "yes" need a review record before the turn can end: ${RECORD}`);
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: lines.join("\n") } }));
} catch {
  process.exit(0); // never block a prompt because the router failed
}
