// Keeps .env.example honest (npm run check:env): every variable the app reads is listed there, every listed one is
// still read, and no client component reads a server-only variable (Next.js inlines only NEXT_PUBLIC_*). Only literal
// process.env.NAME / process.env["NAME"] reads are seen; a name built at runtime (backup-to-drive.mjs's need(k)) isn't.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const web = new URL("..", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const root = join(web, "../..");
// Set by Node, CI or Vercel, never by us.
const PLATFORM = new Set(["CI", "NODE_ENV", "NEXT_RUNTIME", "VERCEL", "VERCEL_ENV", "VERCEL_GIT_COMMIT_SHA", "GITHUB_SHA", "LOCALAPPDATA"]); // LOCALAPPDATA: Windows, for the pub cache; NEXT_RUNTIME: set by Next.js (nodejs or edge)
// Read as an older spelling of another variable that is listed.
const ALIASES = { STORAGE_LOCAL_PATH: "LOCAL_STORAGE_PATH" };
// Inputs only of scripts that nothing runs any more (see docs/launch-checklist.md, Rarely run).
const LEGACY = new Set(["VAULT_MASTER", "VAULT_VIEW"]); // scripts/vault-smoke.mjs, written for the removed Vaultwarden

const files = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return name === "node_modules" || name.startsWith(".") ? [] : files(path);
  return /\.(ts|tsx|mjs|cjs|js)$/.test(name) && !/\.check\.(ts|mjs)$/.test(name) && !name.endsWith("check-env.mjs") ? [path] : [];
});
const config = readdirSync(web).filter((n) => /\.(ts|mjs|cjs|js)$/.test(n) && !n.endsWith(".d.ts")).map((n) => join(web, n));
const app = [...files(join(web, "src")), ...files(join(web, "prisma")), ...config];
const scripts = files(join(web, "scripts"));

const reads = (list) => {
  const found = new Map();
  for (const file of list) {
    for (const m of readFileSync(file, "utf8").matchAll(/process\.env(?:\.([A-Z][A-Z0-9_]*)|\[["']([A-Z][A-Z0-9_]*)["']\])/g)) {
      const name = m[1] ?? m[2];
      found.set(name, [...(found.get(name) ?? []), relative(root, file).replaceAll("\\", "/")]);
    }
  }
  return found;
};
const appReads = reads(app), scriptReads = reads(scripts);
const example = new Set([...readFileSync(join(root, ".env.example"), "utf8").matchAll(/^#?\s*([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]));
const deploy = readFileSync(join(root, "docs/deploy.md"), "utf8");

const problems = [];
for (const [name, where] of appReads) {
  if (!example.has(name) && !PLATFORM.has(name) && !(name in ALIASES)) problems.push(`${name} is read by ${where[0]} but missing from .env.example`);
}
for (const [name, where] of scriptReads) {
  if (!appReads.has(name) && !example.has(name) && !PLATFORM.has(name) && !LEGACY.has(name) && !deploy.includes(name)) problems.push(`${name} is read by ${where[0]} but documented in neither .env.example nor docs/deploy.md`);
}
for (const name of example) {
  if (!appReads.has(name) && !scriptReads.has(name)) problems.push(`${name} is in .env.example but nothing reads it`);
}
for (const file of app.filter((f) => /\.tsx?$/.test(f) && /^﻿?["']use client["']/.test(readFileSync(f, "utf8")))) {
  for (const m of readFileSync(file, "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
    if (!m[1].startsWith("NEXT_PUBLIC_") && m[1] !== "NODE_ENV") problems.push(`${m[1]} is read in the client component ${relative(root, file)}, where only NEXT_PUBLIC_ variables exist`);
  }
}

if (problems.length) { for (const p of problems) console.error(`✗ ${p}`); process.exit(1); }
console.log(`env checks passed: ${example.size} documented, ${appReads.size} read by the app, ${scriptReads.size} by scripts`);
