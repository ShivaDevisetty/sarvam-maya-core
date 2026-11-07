// The restore test's key check (.github/workflows/restore-test.yml): in a restored backup, a sample of every column sealed
// with FIELD_ENCRYPTION_KEY (the list in reencrypt-fields.mjs: Drive connections, Net Worth numbers, server-sealed Vault
// entries) must open with the key, or with FIELD_ENCRYPTION_KEY_PREVIOUS while it's being changed. Browser-sealed Vault
// entries (format 2) are skipped: no server key opens them (ADR 0014). Only counts are printed, never a value.
//   node scripts/backup-fields.mjs sql <schema.prisma> [<columns.txt>]   the sample query, for psql; columns.txt lists
//                                               the restored database's "table.column"s, since a backup can predate one
//   node scripts/backup-fields.mjs check <rows.tsv>      opens each row; fails if any doesn't open
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { fieldKey } from "./backup-to-drive.mjs";
import { COLUMNS, openField, openPayload } from "./reencrypt-fields.mjs";

export const SAMPLE = 20; // rows per column

// Table names from the schema's @@map, so the query follows the schema.
export function tablesOf(schema) {
  return Object.fromEntries([...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, model, body]) => [
    model[0].toLowerCase() + model.slice(1), body.match(/@@map\("([^"]+)"\)/)?.[1] ?? model,
  ]));
}

const literal = (value) => (typeof value === "number" ? String(value) : `'${String(value).replace(/'/g, "''")}'`);

// One row per sampled value: the column's name, its format, then the sealed value (one column, or three for a payload).
// `has` says whether the restored database has a "table.column": a backup made before a column existed has none of it,
// so a sealed column it lacks is skipped, and a filter on a missing column is dropped (before vault_items.format, every
// Vault entry was server-sealed, which is what format 1 means).
export function sampleSql(schema, limit = SAMPLE, has = () => true) {
  const tables = tablesOf(schema);
  const parts = COLUMNS.flatMap((c) => {
    const table = tables[c.model];
    if (!table) throw new Error(`No table for ${c.model} in the schema`);
    if (!has(`${table}.${c.field}`)) return [];
    const filters = Object.entries(c.where ?? {}).filter(([k]) => has(`${table}.${k}`)).map(([k, v]) => `"${k}" = ${literal(v)}`);
    const where = [`"${c.field}" IS NOT NULL`, ...filters].join(" AND ");
    const values = c.format === "payload" ? `"${c.field}", "iv", "authTag"` : `"${c.field}", '', ''`;
    return [`(SELECT '${c.model}.${c.field}', '${c.format}', ${values} FROM "${table}" WHERE ${where} LIMIT ${limit})`];
  });
  return (parts.length ? parts.join("\nUNION ALL\n") : "SELECT 1 WHERE false") + ";";
}

// Opens each sampled row; counts per column. A row opens if either key opens it.
export function tally(lines, keys) {
  const counts = Object.fromEntries(COLUMNS.map((c) => [`${c.model}.${c.field}`, { ok: 0, failed: 0 }]));
  for (const line of lines) {
    if (!line.trim()) continue;
    const [column, format, value, iv, authTag] = line.split("\t");
    const opens = keys.some((key) => {
      try { format === "payload" ? openPayload({ ciphertext: value, iv, authTag }, key) : openField(value, key); return true; }
      catch { return false; }
    });
    (counts[column] ??= { ok: 0, failed: 0 })[opens ? "ok" : "failed"]++;
  }
  return counts;
}

function main() {
  const [mode, path] = process.argv.slice(2);
  if (mode === "sql") {
    // Optional: the restored database's columns, one "table.column" per line (a backup can predate a column).
    const listed = process.argv[4] ? new Set(readFileSync(process.argv[4], "utf8").split("\n").map((l) => l.trim()).filter(Boolean)) : null;
    console.log(sampleSql(readFileSync(path, "utf8"), SAMPLE, listed ? (tc) => listed.has(tc) : undefined));
    return;
  }
  if (mode !== "check" || !path) { console.error("Usage: backup-fields.mjs sql <schema.prisma> | check <rows.tsv>"); process.exit(2); }
  const raw = process.env.FIELD_ENCRYPTION_KEY?.trim();
  if (!raw) { console.error("::error::Missing FIELD_ENCRYPTION_KEY"); process.exit(1); }
  const keys = [fieldKey(raw), ...(process.env.FIELD_ENCRYPTION_KEY_PREVIOUS?.trim() ? [fieldKey(process.env.FIELD_ENCRYPTION_KEY_PREVIOUS.trim())] : [])];
  const counts = tally(readFileSync(path, "utf8").split("\n"), keys);
  console.log("| Sealed column | Opened | Failed |\n|---|---|---|");
  for (const [column, c] of Object.entries(counts)) console.log(`| ${column} | ${c.ok} | ${c.failed} |`);
  const failed = Object.values(counts).reduce((n, c) => n + c.failed, 0);
  if (failed) { console.error(`::error::${failed} sampled value(s) in the backup don't open with FIELD_ENCRYPTION_KEY (or the previous key): the backup's sealed fields couldn't be read after a restore.`); process.exit(1); }
  console.log(`Every sampled sealed value opens with the key (Vault entries sealed in the browser are skipped).`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
