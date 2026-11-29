// Changes FIELD_ENCRYPTION_KEY without losing data (docs/deploy.md, "Change the encryption key"): every value sealed
// with the previous key (FIELD_ENCRYPTION_KEY_PREVIOUS) is opened and sealed again with the new one
// (FIELD_ENCRYPTION_KEY). Run by .github/workflows/rotate-key.yml against production, never on a laptop:
//   node scripts/reencrypt-fields.mjs           dry run: per column, how many values open with the new key, the old one,
//                                               or neither; nothing is written
//   node scripts/reencrypt-fields.mjs --apply   re-seals every old value in one transaction, then checks that everything
//                                               opens with the new key; refuses to start if any value opens with neither
// No value is ever printed. The formats match src/lib/fieldCrypto.ts (encryptField / encryptPayload); the key rules
// match fieldKey() in backup-to-drive.mjs. scripts/reencrypt-fields.check.mjs tests them (npm run check:rotate).
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { fieldKey } from "./backup-to-drive.mjs";

// Every column sealed with the key (prisma/schema.prisma). "field": "v1:" + base64 iv:tag:data in one column.
// "payload": hex ciphertext, iv and authTag in three columns (VaultItem).
export const COLUMNS = [
  { model: "storageConnection", field: "configEnc", format: "field", nullable: false },
  { model: "bankAccount", field: "accountNumberEnc", format: "field", nullable: true },
  { model: "bankAccount", field: "routingNumberEnc", format: "field", nullable: true },
  { model: "creditCard", field: "accountNumberEnc", format: "field", nullable: true },
  { model: "loan", field: "loanNumberEnc", format: "field", nullable: true },
  { model: "expenseTransaction", field: "merchantEnc", format: "field", nullable: true },
  { model: "expenseTransaction", field: "paymentRefEnc", format: "field", nullable: true }, // a payment reference (B2)
  { model: "calendarFeed", field: "tokenEnc", format: "field", nullable: false }, // Calendar's feed link (ADR 0022)
  { model: "vaultPinDevice", field: "shareEnc", format: "field", nullable: false }, // the server's half of each device PIN (ADR 0025)
  // Format 2 entries are sealed in the browser with the vault key (ADR 0014); this key never touches them.
  { model: "vaultItem", field: "ciphertext", format: "payload", nullable: false, where: { format: 1 } },
];

export function openField(stored, key) {
  if (typeof stored !== "string" || !stored.startsWith("v1:")) throw new Error("not a sealed value");
  const [iv, tag, data] = stored.slice(3).split(":").map((p) => Buffer.from(p, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
export function sealField(plain, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return "v1:" + [iv, cipher.getAuthTag(), data].map((p) => p.toString("base64")).join(":");
}
export function openPayload({ ciphertext, iv, authTag }, key) {
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "hex"));
  decipher.setAuthTag(Buffer.from(authTag, "hex"));
  return decipher.update(ciphertext, "hex", "utf8") + decipher.final("utf8");
}
export function sealPayload(plain, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = cipher.update(plain, "utf8", "hex") + cipher.final("hex");
  return { ciphertext, iv: iv.toString("hex"), authTag: cipher.getAuthTag().toString("hex") };
}

const opener = (column) => (column.format === "payload" ? (row, key) => openPayload(row, key) : (row, key) => openField(row[column.field], key));

// What one row's value needs: "new" (opens with the new key already), "old" (re-seal it) or "unreadable".
export function classify(column, row, newKey, oldKey) {
  const open = opener(column);
  try { open(row, newKey); return "new"; } catch { /* not the new key */ }
  try { open(row, oldKey); return "old"; } catch { /* not the old key either */ }
  return "unreadable";
}

// The columns to write for a row sealed with the old key, sealed with the new one.
export function reseal(column, row, newKey, oldKey) {
  const plain = opener(column)(row, oldKey);
  return column.format === "payload" ? sealPayload(plain, newKey) : { [column.field]: sealField(plain, newKey) };
}

async function main() {
  const fail = (message) => { console.error(`::error::${message}`); process.exit(1); };
  const apply = process.argv.includes("--apply");
  const newRaw = process.env.FIELD_ENCRYPTION_KEY?.trim(), oldRaw = process.env.FIELD_ENCRYPTION_KEY_PREVIOUS?.trim();
  if (!newRaw || Buffer.from(newRaw, "base64").length !== 32) fail("FIELD_ENCRYPTION_KEY must be the new key: 32 random bytes of base64 (openssl rand -base64 32)");
  if (!oldRaw) fail("FIELD_ENCRYPTION_KEY_PREVIOUS must be the key the data is sealed with now");
  if (newRaw === oldRaw) fail("FIELD_ENCRYPTION_KEY and FIELD_ENCRYPTION_KEY_PREVIOUS are the same; set the new key first");
  const newKey = fieldKey(newRaw), oldKey = fieldKey(oldRaw);

  const { Prisma, PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  const keepsUpdatedAt = (model) => !!Prisma.dmmf.datamodel.models.find((m) => m.name.toLowerCase() === model.toLowerCase())?.fields.some((f) => f.name === "updatedAt");
  const read = (c) => prisma[c.model].findMany({
    where: { ...(c.nullable ? { [c.field]: { not: null } } : {}), ...(c.where ?? {}) },
    select: { id: true, [c.field]: true, ...(c.format === "payload" ? { iv: true, authTag: true } : {}), ...(keepsUpdatedAt(c.model) ? { updatedAt: true } : {}) },
  });

  try {
    const plan = [];
    console.log("| Column | Rows | New key | Old key (to re-seal) | Unreadable |\n|---|---|---|---|---|");
    for (const c of COLUMNS) {
      const rows = await read(c);
      const states = rows.map((row) => classify(c, row, newKey, oldKey));
      const count = (s) => states.filter((x) => x === s).length;
      console.log(`| ${c.model}.${c.field} | ${rows.length} | ${count("new")} | ${count("old")} | ${count("unreadable")} |`);
      plan.push({ c, rows: rows.filter((_, i) => states[i] === "old"), unreadable: count("unreadable") });
    }
    const unreadable = plan.reduce((n, p) => n + p.unreadable, 0), toReseal = plan.reduce((n, p) => n + p.rows.length, 0);
    if (unreadable) fail(`${unreadable} value(s) open with neither key; nothing was changed. Check FIELD_ENCRYPTION_KEY_PREVIOUS is the key in use now.`);
    if (!apply) { console.log(`\nDry run: ${toReseal} value(s) would be re-sealed with the new key. Run again with apply to do it.`); return; }

    // One transaction: either every value is re-sealed, or none is. updatedAt is kept, so records don't look edited.
    // The column's filter is part of the write too: a vault entry moved to the browser's key (format 2) after it was
    // read isn't overwritten; the whole run stops instead (record not found) and can simply be run again.
    await prisma.$transaction(plan.flatMap(({ c, rows }) => rows.map((row) => prisma[c.model].update({
      where: { id: row.id, ...(c.where ?? {}) },
      data: { ...reseal(c, row, newKey, oldKey), ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}) },
    }))));
    for (const c of COLUMNS) {
      const left = (await read(c)).filter((row) => classify(c, row, newKey, oldKey) !== "new").length;
      if (left) fail(`${left} value(s) in ${c.model}.${c.field} still don't open with the new key after re-sealing`);
    }
    console.log(`\nRe-sealed ${toReseal} value(s); every value now opens with the new key. Remove FIELD_ENCRYPTION_KEY_PREVIOUS from Vercel and GitHub.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error(`::error::${e.message}`); process.exit(1); });
