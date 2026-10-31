// The DEV pipeline runs this before it touches a database, and again on what Vercel's previews will connect to, so a
// production connection string in the wrong place stops the run instead of migrating or filling the live database.
// PROD_DB_ENDPOINT is the production compute's endpoint (ep-...), a GitHub variable: the pipeline can't read PROD's
// secrets, and that's the point. Neon gives every branch its own endpoint, pooled or direct.
//   node dev-db-guard.mjs            checks DATABASE_URL and DIRECT_URL in the environment
//   node dev-db-guard.mjs <env file> checks the same two in a file `vercel pull` wrote
import { readFileSync } from "node:fs";

const endpointOf = (host) => host.split(".")[0].replace(/-pooler$/, "");
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ""; } };
const stop = (message) => { console.error(`::error::${message}`); process.exit(1); };

const production = endpointOf((process.env.PROD_DB_ENDPOINT ?? "").trim());
if (!production) stop("Set the GitHub variable PROD_DB_ENDPOINT (docs/deploy.md, section 3a), so DEV can tell it isn't on production.");

const file = process.argv[2];
const values = file
  ? Object.fromEntries(readFileSync(file, "utf8").split(/\r?\n/).flatMap((line) => {
      const found = line.match(/^(DATABASE_URL|DIRECT_URL)="?([^"]*)"?$/);
      return found ? [[found[1], found[2]]] : [];
    }))
  : { DATABASE_URL: process.env.DATABASE_URL, DIRECT_URL: process.env.DIRECT_URL };

for (const name of ["DATABASE_URL", "DIRECT_URL"]) {
  const host = hostOf(values[name] ?? "");
  if (!host) stop(`${name} is missing or unreadable${file ? " in Vercel's Preview settings" : ""}. Set it to the Neon dev branch (docs/deploy.md, section 3a).`);
  if (endpointOf(host) === production) stop(`${name} points at the production database. Set it to the Neon dev branch before DEV runs again.`);
}
console.log("ok    DEV is not connected to production");
