#!/usr/bin/env node
// PROD's migration gate: a migration added (or changed) since <base> that can lose data stops the release unless its
// folder name is in the approved list (prod.yml's approve_destructive input). Data-losing means DELETE, TRUNCATE,
// DROP TABLE / SCHEMA / DATABASE, or dropping a column; routine statements Prisma writes (DROP DEFAULT, DROP NOT NULL,
// DROP INDEX, DROP CONSTRAINT) lose no data and pass. Comments are ignored. Each finding goes to the job summary.
//   node scripts/check-migrations.mjs <base-sha> [approved,folder,names]
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = "apps/web/prisma/migrations/";

// The data-losing statements in one migration's SQL, as short labels with the statement's start.
export function destructiveStatements(sql) {
  const code = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
  const found = [];
  for (const raw of code.split(";")) {
    const s = raw.replace(/\s+/g, " ").trim();
    if (!s) continue;
    const label =
      /^DELETE\s+FROM\b/i.test(s) || /\bDELETE\s+FROM\b/i.test(s) ? "DELETE" :
      /\bTRUNCATE\b/i.test(s) ? "TRUNCATE" :
      /^DROP\s+(TABLE|SCHEMA|DATABASE)\b/i.test(s) ? `DROP ${s.split(" ")[1].toUpperCase()}` :
      /^ALTER\s+TABLE\b/i.test(s) && /\bDROP\s+(COLUMN\s+)?(?!CONSTRAINT\b|DEFAULT\b|NOT\b|IDENTITY\b|EXPRESSION\b)("?\w)/i.test(s) ? "DROP COLUMN" :
      null;
    if (label) found.push({ label, statement: s.slice(0, 120) });
  }
  return found;
}

function main() {
  const [baseArg = "", approvedArg = ""] = process.argv.slice(2);
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  let base = baseArg;
  if (!base || /^0+$/.test(base)) { try { base = git("merge-base", "HEAD", "origin/main"); } catch { base = ""; } }
  if (!base) { console.error("check-migrations: no base commit to compare with"); process.exit(1); }

  const approved = new Set(approvedArg.split(",").map((s) => s.trim()).filter(Boolean));
  const files = git("diff", "--name-only", "--diff-filter=AM", `${base}...HEAD`, "--", DIR).split("\n").filter((f) => f.endsWith("/migration.sql"));
  const rows = [];
  let blocked = 0;
  for (const file of files) {
    const name = file.slice(DIR.length).split("/")[0];
    for (const f of destructiveStatements(readFileSync(path.join(ROOT, file), "utf8"))) {
      const ok = approved.has(name);
      if (!ok) blocked++;
      rows.push(`| ${name} | ${f.label} | \`${f.statement.replaceAll("|", "\\|").replaceAll("`", "'")}\` | ${ok ? "approved for this run" : "**not approved**"} |`);
    }
  }
  for (const name of approved) if (!files.some((f) => f.startsWith(`${DIR}${name}/`))) console.log(`::warning::approve_destructive names ${name}, which isn't a new migration in this release`);
  if (rows.length) {
    const summary = ["### Data-losing migration statements", "", "| Migration | Kind | Statement | Status |", "|---|---|---|---|", ...rows, ""].join("\n");
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  }
  if (blocked) {
    console.error(`✗ ${blocked} data-losing statement(s) in new migrations. If they're intended, run PROD again with approve_destructive set to the migration folder name(s).`);
    process.exit(1);
  }
  console.log(`migrations checked: ${files.length} new since ${base.slice(0, 7)}${rows.length ? ", data-losing ones approved" : ", none can lose data"}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
