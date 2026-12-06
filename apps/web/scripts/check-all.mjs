// Every logic check (npm run check:<name>), in CI's order: CI's Checks stage runs this script, and so does the pre-push
// hook (scripts/pre-push.sh), so a push can't carry a failure that only PROD would find. Stops at the first failure.
// Not here: check:storage-api, which needs a running site (AUDIT_URL).
//   npm run check:all
import { spawnSync } from "node:child_process";

export const CHECKS = [
  "palettes", "colors", "tokens",
  "env", "credits", "deps", "depgate", "rotate", "branches", "migrations", "storage", "exports", "ratelimit", "filecontent", "csp", "importprefs", "content", "account", "backup", "journey", "calendar",
  "quickadd", "scan", "photoframe", "buddy", "identity", "taskdates", "fitness", "notes", "categories",
  "categoryrules", "categorylook", "csv", "origin", "biomarkers", "more", "solar", "icons", "looks", "display", "sidebar", "mobilenav", "motion", "motionstate", "rtl", "shortcuts", "destinations", "vault", "webauthn", "pwa", "push", "reminders", "geocache",
  "quotas", "invites", "currency", "statement", "support", "budget", "planning", "presets", "reconcile", "planning-preferences", "finance-math", "errorlog", "brandlogos", "search", "homelayout", "wealth", "skills", "reference",
];

for (const name of CHECKS) {
  console.log(`== ${name} ==`);
  // One command string through the shell (npm is npm.cmd on Windows); the names are the fixed list above.
  const { status } = spawnSync(`npm run --silent check:${name}`, { stdio: "inherit", shell: true });
  if (status !== 0) {
    console.error(`check:all stopped: check:${name} failed.`);
    process.exit(status || 1);
  }
}
console.log(`check:all: all ${CHECKS.length} checks passed`);
