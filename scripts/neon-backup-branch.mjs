#!/usr/bin/env node
// A restore point: makes a Neon branch of production (the project's default branch) as it is now, then deletes the
// oldest branches with the same name prefix so only the newest `keep` remain. Nothing else is ever deleted: production,
// dev, protected branches and Neon's own restore backups never match the prefix (see toPrune and its check).
//   NEON_API_KEY=… NEON_PROJECT_ID=… node scripts/neon-backup-branch.mjs <name> <prefix> <keep>
// Used by .github/workflows/prod.yml (prod-pre-migrate-<run id>, keep 3) right before `prisma migrate deploy`, and
// by rotate-key.yml (prod-pre-rotate-<run id>, keep 2). The branch has no compute, so it costs no compute hours;
// docs/deploy.md, "Roll back", says how to restore production from it.
import { pathToFileURL } from "node:url";

const API = "https://console.neon.tech/api/v2";

// The branches to delete: same prefix, not the default or protected, oldest first beyond the newest `keep`.
export function toPrune(branches, prefix, keep) {
  if (!prefix || prefix.length < 8) throw new Error("refusing a short prefix");
  return branches
    .filter((b) => b.name?.startsWith(prefix) && !b.default && !b.protected)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(keep);
}

async function main() {
  const [name, prefix, keepArg] = process.argv.slice(2);
  const fail = (message) => { console.error(`::error::${message}`); process.exit(1); };
  const key = process.env.NEON_API_KEY, project = process.env.NEON_PROJECT_ID;
  if (!key) fail("Add the GitHub secret NEON_API_KEY (Neon console > Account settings > API keys); docs/deploy.md, section 3");
  if (!project) fail("Set NEON_PROJECT_ID");
  const keep = Number(keepArg);
  if (!name?.startsWith(prefix ?? "\0") || !Number.isInteger(keep) || keep < 1) fail("Usage: neon-backup-branch.mjs <name> <prefix> <keep>, with the name starting with the prefix");

  const neon = async (path, init = {}) => {
    const res = await fetch(`${API}/projects/${project}${path}`, {
      ...init, headers: { Accept: "application/json", Authorization: `Bearer ${key}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(`Neon API ${res.status} on ${init.method ?? "GET"} ${path}: ${body.message ?? res.statusText}`), { status: res.status });
    return body;
  };

  const { branches } = await neon("/branches");
  const production = branches.find((b) => b.default);
  if (!production) fail("The project has no default branch");
  const { branch } = await neon("/branches", { method: "POST", body: JSON.stringify({ branch: { name, parent_id: production.id } }) });
  // The copy is taken when Neon accepts the request; wait until it's ready so nothing races it.
  for (let i = 0; i < 30; i++) {
    const { branch: now } = await neon(`/branches/${branch.id}`);
    if (now.current_state === "ready") break;
    if (i === 29) fail(`Branch ${name} isn't ready after 60 seconds`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log(`Restore point ${name} (${branch.id}) made from ${production.name} (${production.id}).`);

  const { branches: now } = await neon("/branches");
  for (const old of toPrune(now, prefix, keep)) {
    try {
      await neon(`/branches/${old.id}`, { method: "DELETE" });
      console.log(`Deleted the older restore point ${old.name}.`);
    } catch (e) {
      console.log(`::warning::Couldn't delete ${old.name}: ${e.message}`); // a busy or child-holding branch waits for next time
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error(`::error::${e.message}`); process.exit(1); });
