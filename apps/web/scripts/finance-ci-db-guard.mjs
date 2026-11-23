// CI-only guard for finance integration tests. It intentionally refuses local
// ad-hoc runs and every production-looking target.
const value = process.env.FINANCE_CI_DATABASE_URL || process.env.DATABASE_URL || "";
const ci = process.env.CI === "true";

if (!ci) throw new Error("Finance integration tests require CI=true and an ephemeral database");
if (!value) throw new Error("FINANCE_CI_DATABASE_URL is required");

let url;
try { url = new URL(value); } catch { throw new Error("FINANCE_CI_DATABASE_URL must be a PostgreSQL URL"); }
if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error("Finance integration tests require PostgreSQL");

const host = url.hostname.toLowerCase();
const local = host === "localhost" || host === "127.0.0.1" || host === "::1";
const blocked = /neon|vercel|prod|production|supabase|render|railway|amazonaws/.test(host);
const allowlisted = (process.env.FINANCE_CI_DB_HOST_ALLOWLIST || "")
  .split(",").map((item) => item.trim().toLowerCase()).filter(Boolean).includes(host);

if (blocked || (!local && !allowlisted)) {
  throw new Error("Finance integration tests refuse non-local or non-allowlisted database targets");
}

console.log(`finance CI database target accepted: ${local ? "local service" : "allowlisted host"}`);
