// npm run check:skills (from apps/web; also in check:all): the Codex copies of the shared Ponytail skills
// (.agents/skills, CODEX.md) match their source in .claude/skills. Codex keeps three files of its own on purpose (listed
// below); they're never compared or overwritten. To bring the copies up to date after editing a source skill:
//   node scripts/check-skills-sync.mjs --write
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, ".claude", "skills");
const COPY = path.join(ROOT, ".agents", "skills");

// The same for Claude Code and Codex.
const SHARED = ["ponytail-audit", "ponytail-debt", "ponytail-gain", "ponytail-review"];
// Codex's own: Ponytail on for every coding task with ultra as its default, the help table to match, and its updater.
const CODEX_OWN = [".agents/skills/ponytail/SKILL.md", ".agents/skills/ponytail-help/SKILL.md", ".agents/skills/ponytail-update/SKILL.md"];

const write = process.argv.includes("--write");
const same = (a, b) => a.replace(/\r\n/g, "\n").trimEnd() === b.replace(/\r\n/g, "\n").trimEnd();
const filesIn = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((name) => {
  const full = path.join(dir, name);
  return statSync(full).isDirectory() ? filesIn(full).map((f) => path.join(name, f)) : [name];
}) : []);

const problems = [];
for (const skill of SHARED) {
  const from = path.join(SOURCE, skill), to = path.join(COPY, skill);
  if (!existsSync(from)) { problems.push(`.claude/skills/${skill} is missing (the source)`); continue; }
  for (const file of filesIn(from)) {
    const source = readFileSync(path.join(from, file), "utf8");
    const target = path.join(to, file);
    if (existsSync(target) && same(source, readFileSync(target, "utf8"))) continue;
    if (write) { mkdirSync(path.dirname(target), { recursive: true }); writeFileSync(target, source); console.log(`synced .agents/skills/${skill}/${file}`); }
    else problems.push(`.agents/skills/${skill}/${file} differs from .claude/skills/${skill}/${file}`);
  }
  for (const file of filesIn(to)) if (!existsSync(path.join(from, file))) problems.push(`.agents/skills/${skill}/${file} has no source in .claude/skills/${skill}`);
}
for (const file of CODEX_OWN) if (!existsSync(path.join(ROOT, file))) problems.push(`${file} is listed as Codex's own but is missing`);

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  console.error("Run node scripts/check-skills-sync.mjs --write after changing a shared skill in .claude/skills.");
  process.exit(1);
}
console.log(`skills: ${SHARED.length} shared skills match their source; ${CODEX_OWN.length} Codex files kept as they are`);
