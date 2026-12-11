#!/usr/bin/env node
// Publishes the public sarvix-app repository (https://github.com/ShivaDevisetty/sarvix-app): README, user guide,
// LICENSE and images only, no source code. One way, from this private repo, and never by pushing this repo:
//
//   1. Only publish/sarvix-app/ is copied. Nothing else in this repo can reach the public one.
//   2. The copy goes to a separate folder (default ../sarvix-app) that is its own git repository with its own history
//      and a single remote, "public". This repo never gets that remote, so its history can't be pushed there.
//   3. Every file is checked: allowed types only, and no secrets, private addresses or admin-only details. An image is
//      published only when its path and SHA-256 are in IMAGES below, since nothing can read what a picture shows.
//   4. If anything changed, it is committed there. Pushing is left to you; the command is printed at the end.
//
// Usage (from the repo root):  node scripts/sync-public-app.mjs [export-folder]
// Exit code 1 means nothing was committed; the reason is printed.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "publish", "sarvix-app");
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, "..", "sarvix-app"));
const PUBLIC_URL = "https://github.com/ShivaDevisetty/sarvix-app.git";

// What may be published: documents and pictures. Anything else (code, config, env files, workflows) stops the sync.
const ALLOWED = /(^LICENSE$|\.(md|txt|png|jpe?g|webp|svg)$)/i;
// The only images that may be published, by path and SHA-256: each one looked at and cleared by hand (our own art, no
// screenshots of the app, nothing from Cashew, Freepik or pch.vector). A new or changed image needs a line here.
const IMAGES = {
  "assets/sarvix-logo.png": "86a57a7e9b27853c5948425ab7247435229b2f54384a9e72ab1c9c69a07d145c", // Brand Kit V3.2 hidden-S mark (02-png/logo-transparent-512.png)
};
const IMAGE = /\.(png|jpe?g|webp|svg)$/i;
// What must never appear in a published text file.
const FORBIDDEN = [
  [/sarvam-maya-core\.vercel\.app|\.vercel\.app\b/i, "a deployment address"],
  [/github\.com\/ShivaDevisetty\/sarvam-maya-core/i, "the private repository's address"],
  [/neon\.tech|postgres(ql)?:\/\//i, "a database address"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\b(ghp|gho|github_pat)_[A-Za-z0-9_]{20,}|\bAKIA[0-9A-Z]{16}\b|\bsk-[A-Za-z0-9]{20,}|\bxox[bpas]-[A-Za-z0-9-]{10,}/, "an access token"],
  [/\b[A-Z][A-Z0-9_]*(SECRET|TOKEN|PASSWORD|PASSPHRASE|_KEY)\s*=/, "an environment variable with a value"],
  [/changeme|@dashboard\.local|SEED_ADMIN/i, "a seeded test account"],
  [/\/(vault|identity|banking|trips|contacts|settings|budget|files)\b/i, "an admin-only page"],
  [/backup\.yml|prod\.yml|\.github\/workflows/i, "a private workflow"],
  // The public pages name no third-party products, libraries, fonts or picture sources.
  [/cashew|freepik|flaticon|pch\.vector|kokoska|metropolis|bruno ace|rajdhani|tesseract|leaflet|next\.js|prisma|neon\b|flutter/i, "a third-party product name"],
];

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: OUT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
const fail = (message) => { console.error(`\nNot published: ${message}`); process.exit(1); };
const files = (dir, base = dir) => readdirSync(dir).flatMap((name) => {
  const full = path.join(dir, name);
  return statSync(full).isDirectory() ? files(full, base) : [path.relative(base, full).split(path.sep).join("/")];
});

// 1. Check the source before copying anything.
if (!existsSync(SOURCE)) fail(`${SOURCE} doesn't exist.`);
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) fail("the export folder must be outside this repository.");
const problems = [];
for (const rel of files(SOURCE)) {
  if (!ALLOWED.test(path.basename(rel))) { problems.push(`${rel}: this file type isn't published (documents and images only)`); continue; }
  if (IMAGE.test(rel)) {
    const hash = createHash("sha256").update(readFileSync(path.join(SOURCE, rel))).digest("hex");
    if (IMAGES[rel] !== hash) problems.push(`${rel}: this image isn't in the allowlist (IMAGES in scripts/sync-public-app.mjs; sha256 ${hash})`);
  }
  if (!/\.(md|txt|svg)$|^LICENSE$/i.test(path.basename(rel))) continue;
  readFileSync(path.join(SOURCE, rel), "utf8").split(/\r?\n/).forEach((line, i) => {
    for (const [pattern, what] of FORBIDDEN) if (pattern.test(line)) problems.push(`${rel}:${i + 1}: ${what}`);
  });
}
if (problems.length) fail(`fix these in publish/sarvix-app first:\n  ${problems.join("\n  ")}`);

// 2. The export repository: its own history, one remote ("public"), nothing shared with this repo.
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
if (!existsSync(path.join(OUT, ".git"))) {
  run("git", ["init", "-q", "-b", "main"]);
  run("git", ["remote", "add", "public", PUBLIC_URL]);
}
const remotes = run("git", ["remote", "-v"]).split("\n").filter(Boolean);
if (remotes.some((r) => !r.startsWith(`public\t${PUBLIC_URL} `))) fail(`${OUT} has a remote other than "public" (${PUBLIC_URL}).`);
if (run("git", ["rev-parse", "--show-toplevel"]).toLowerCase() !== OUT.split(path.sep).join("/").toLowerCase()) fail(`${OUT} is inside another git repository.`);
// Commits show only the GitHub no-reply address of whoever runs this.
const email = execFileSync("git", ["config", "user.email"], { cwd: ROOT, encoding: "utf8" }).trim();
if (!/@users\.noreply\.github\.com$/.test(email)) fail(`your git email (${email}) would be public in the commit; set a GitHub no-reply address first.`);

// 3. Replace the export's contents with the checked source.
for (const name of readdirSync(OUT)) if (name !== ".git") rmSync(path.join(OUT, name), { recursive: true, force: true });
// File by file: fs.cpSync crashes Node 26 on Windows when copying into an existing folder on the same drive.
for (const rel of files(SOURCE)) {
  mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
  copyFileSync(path.join(SOURCE, rel), path.join(OUT, rel));
}
for (const rel of files(OUT).filter((f) => !f.startsWith(".git/"))) {
  if (!ALLOWED.test(path.basename(rel))) fail(`${rel} appeared in the export.`);
}

// 4. Commit if anything changed, then say how to publish.
run("git", ["add", "-A"]);
const changed = run("git", ["status", "--porcelain"]);
if (!changed) { console.log(`Nothing changed in ${OUT}.`); process.exit(0); }
const name = execFileSync("git", ["config", "user.name"], { cwd: ROOT, encoding: "utf8" }).trim();
run("git", ["-c", `user.name=${name}`, "-c", `user.email=${email}`, "commit", "-q", "-m", `Update the public pages (${new Date().toISOString().slice(0, 10)})`]);
console.log(`Committed in ${OUT}:\n${changed}\n\n${run("git", ["log", "--oneline", "-3"])}`);
console.log(`\nCheck it, then publish with:\n  git -C "${OUT}" push public main`);
