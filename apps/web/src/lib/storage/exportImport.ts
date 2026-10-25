import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { Prisma } from "@prisma/client";
import { strFromU8, strToU8, unzipSync, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { prisma } from "@/lib/prisma";
import { driveStream, localPathOf, putBytes } from "./backends";

// Export everything / Import (Settings > Data & Storage). The zip holds:
//   csv/       Finance, Expenses, Cashflow, Bills, Subscriptions, Deadlines; money columns stay in their own currency
//              and each file ends with a subtotal per currency (never converted)
//   notes/     every note as Markdown
//   json/      every module's records as JSON (this is what Import reads back)
//   files/     the files themselves, when "Include files" is ticked
// Accounts, sessions, logs, storage credentials and thumbnails are not in it, and passwords live in Bitwarden.
// Locked banking fields stay encrypted: they only open on a dashboard with the same FIELD_ENCRYPTION_KEY.
// Both run inside one request (no disk to keep a zip on): the export streams out as it is built.

const SKIP = new Set(["User", "Session", "NotificationPreference", "AuditLog", "LoginAttempt", "StorageSettings", "FileThumb", "FxRate"]);
type Model = (typeof Prisma.dmmf.datamodel.models)[number];
const delegate = (name: string) => (prisma as unknown as Record<string, { findMany: (a?: unknown) => Promise<Record<string, unknown>[]>; createMany: (a: unknown) => Promise<{ count: number }> }>)[name[0].toLowerCase() + name.slice(1)];

// Models to carry, parents before children (so foreign keys exist when children are inserted).
export function models(): Model[] {
  const list = Prisma.dmmf.datamodel.models.filter((m) => !SKIP.has(m.name));
  const names = new Set(list.map((m) => m.name));
  const deps = new Map(list.map((m) => [m.name, m.fields.filter((f) => f.kind === "object" && f.relationFromFields?.length && f.type !== m.name && names.has(f.type)).map((f) => f.type)]));
  const out: Model[] = [], seen = new Set<string>();
  const visit = (m: Model) => { if (seen.has(m.name)) return; seen.add(m.name); for (const d of deps.get(m.name) ?? []) visit(list.find((x) => x.name === d)!); out.push(m); };
  list.forEach(visit);
  return out;
}

// ---- CSV ----
const cell = (v: unknown) => { const s = v instanceof Date ? v.toISOString().slice(0, 10) : v === null || v === undefined ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function csv(header: string[], rows: unknown[][], money?: { amount: number; currency: number; group?: number }) {
  const lines = [header, ...rows].map((r) => r.map(cell).join(","));
  if (money) {
    const totals = new Map<string, Prisma.Decimal>();
    for (const r of rows) {
      const key = [r[money.currency], money.group !== undefined ? r[money.group] : ""].filter(Boolean).join(" ");
      totals.set(key, (totals.get(key) ?? new Prisma.Decimal(0)).add(new Prisma.Decimal(String(r[money.amount] ?? 0))));
    }
    lines.push("");
    for (const [key, total] of [...totals].sort()) lines.push([`Subtotal ${key}`, ...header.slice(1).map((_, i) => (i + 1 === money.amount ? total.toFixed(2) : ""))].map(cell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

export const noteMarkdown = (n: { title: string; content: string; tags: string[]; updatedAt: Date }) =>
  `# ${n.title}\n\n${n.tags.length ? `Tags: ${n.tags.join(", ")}\n\n` : ""}${n.content}\n\n_Updated ${n.updatedAt.toISOString()}_\n`;
export const noteFileName = (n: { id: string; title: string }) => `${(n.title || "untitled").replace(/[^\w .-]+/g, "_").slice(0, 80)}-${n.id.slice(-6)}.md`;

// ---- export ----
// The zip as a stream, written while the response is being sent.
export function exportStream(includeFiles: boolean): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      const zip = new Zip((err, chunk, final) => { if (err) controller.error(err); else { controller.enqueue(chunk); if (final) controller.close(); } });
      writeExport(zip, includeFiles).catch((e) => controller.error(e));
    },
  });
}

async function writeExport(zip: Zip, includeFiles: boolean) {
  const text = (name: string, body: string) => { const f = new ZipDeflate(name, { level: 6 }); zip.add(f); f.push(strToU8(body), true); };

  const counts: Record<string, number> = {};
  for (const m of models()) {
    const rows = await delegate(m.name).findMany();
    counts[m.name] = rows.length;
    text(`json/${m.name}.json`, JSON.stringify(rows, null, 1));
  }

  const [tx, ex, cf, bills, subs, deadlines, notes] = await Promise.all([
    prisma.transaction.findMany({ orderBy: { date: "asc" } }), prisma.expenseTransaction.findMany({ orderBy: { date: "asc" } }), prisma.cashflowEntry.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.bill.findMany({ orderBy: { dueDate: "asc" } }), prisma.subscription.findMany({ orderBy: { nextRenewal: "asc" } }), prisma.task.findMany({ where: { dueDate: { not: null } }, orderBy: { dueDate: "asc" } }), prisma.note.findMany({ where: { deletedAt: null } }),
  ]);
  text("csv/finance-transactions.csv", csv(["Date", "Type", "Category", "Merchant", "Account", "Amount", "Currency", "Note"], tx.map((t) => [t.date, t.type, t.category, t.merchant, t.accountRef, t.amount, t.currency, t.note]), { amount: 5, currency: 6, group: 1 }));
  text("csv/expenses.csv", csv(["Date", "Type", "Description", "Merchant", "Amount", "Currency", "Tags", "Notes"], ex.map((t) => [t.date, t.type, t.description, t.merchant, t.amount, t.currency, t.tags.join(" "), t.notes]), { amount: 4, currency: 5, group: 1 }));
  text("csv/cashflow.csv", csv(["Person", "Direction", "Description", "Amount", "Currency", "Due", "Notes"], cf.map((c) => [c.person, c.direction, c.description, c.amount, c.currency, c.dueDate, c.notes]), { amount: 3, currency: 4, group: 1 }));
  text("csv/bills.csv", csv(["Name", "Due", "Amount", "Currency", "Recurring", "Paid"], bills.map((b) => [b.name, b.dueDate, b.amount, b.currency, b.recurring, b.paid]), { amount: 2, currency: 3 }));
  text("csv/subscriptions.csv", csv(["Name", "Billing cycle", "Amount", "Currency", "Next renewal", "Active", "Notes"], subs.map((s) => [s.name, s.billingCycle, s.amount, s.currency, s.nextRenewal, s.active, s.notes]), { amount: 2, currency: 3 }));
  text("csv/deadlines.csv", csv(["Title", "Due", "List", "Completed", "Notes"], deadlines.map((d) => [d.title, d.dueDate, d.list, d.completed, d.notes]))); // dated To-Do tasks
  for (const n of notes) text(`notes/${noteFileName(n)}`, noteMarkdown(n));

  let fileCount = 0;
  if (includeFiles) {
    for (const f of await prisma.fileRecord.findMany()) {
      try {
        const stream = f.provider === "GOOGLE_DRIVE"
          ? Readable.fromWeb((await driveStream(f)).body as import("node:stream/web").ReadableStream)
          : createReadStream(localPathOf(f.providerPath) ?? "");
        const entry = new ZipPassThrough(`files/${f.id}/${f.fileName.replace(/[\\/]/g, "_")}`);
        zip.add(entry);
        for await (const chunk of stream) entry.push(chunk as Uint8Array);
        entry.push(new Uint8Array(0), true);
        fileCount++;
      } catch { /* missing from storage: listed in json/FileRecord.json only */ }
    }
  }
  text("manifest.json", JSON.stringify({ app: "sarvam-maya-core", version: 1, exportedAt: new Date().toISOString(), includeFiles, counts, files: fileCount }, null, 2));
  text("README.txt", "Sarvam Maya Core export.\r\ncsv/: money and deadlines (each currency kept separate, with subtotals). notes/: Markdown.\r\njson/: every record (Settings > Data & Storage > Import reads these). files/: the files, if included.\r\nLocked banking fields stay encrypted and only open on a dashboard with the same FIELD_ENCRYPTION_KEY.\r\nPasswords are not included: they live in Bitwarden.\r\n");
  zip.end();
}

// ---- import ----
function readZip(file: Buffer, only: (name: string) => boolean) { return unzipSync(new Uint8Array(file), { filter: (f) => only(f.name) }); }

// What an export zip would add: per module, records in the file, already here (same id), and new.
export async function previewImport(zipBytes: Buffer) {
  const entries = readZip(zipBytes, (n) => n.startsWith("json/") || n === "manifest.json");
  if (!entries["manifest.json"]) throw new Error("This isn't a Sarvam Maya Core export (no manifest.json)");
  const manifest = JSON.parse(strFromU8(entries["manifest.json"]));
  if (manifest.app !== "sarvam-maya-core") throw new Error("This isn't a Sarvam Maya Core export");
  const rows: { model: string; inFile: number; existing: number; added: number }[] = [];
  for (const m of models()) {
    const raw = entries[`json/${m.name}.json`];
    if (!raw) continue;
    const list = JSON.parse(strFromU8(raw)) as { id: string }[];
    const have = new Set((await delegate(m.name).findMany({ where: { id: { in: list.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id as string));
    rows.push({ model: m.name, inFile: list.length, existing: have.size, added: list.length - have.size });
  }
  return { exportedAt: manifest.exportedAt as string, includeFiles: !!manifest.includeFiles, models: rows.filter((r) => r.inFile) };
}

// Adds every record that isn't here yet (same id = already here, left as it is). Records are given to this
// dashboard's data owner; links to records that don't exist are cleared when optional, else the record is skipped.
export async function applyImport(zipBytes: Buffer, ownerId: string) {
  const entries = readZip(zipBytes, (n) => n.startsWith("json/"));
  const result: Record<string, { added: number; skipped: number }> = {};
  for (const m of models()) {
    const raw = entries[`json/${m.name}.json`];
    if (!raw) continue;
    const list = JSON.parse(strFromU8(raw)) as Record<string, unknown>[];
    const scalars = new Set(m.fields.filter((f) => f.kind === "scalar" || f.kind === "enum").map((f) => f.name));
    const have = new Set((await delegate(m.name).findMany({ where: { id: { in: list.map((r) => r.id) } }, select: { id: true } })).map((r) => r.id as string));
    let todo = list.filter((r) => !have.has(r.id as string)).map((r) => {
      const row = Object.fromEntries(Object.entries(r).filter(([k]) => scalars.has(k)));
      if ("userId" in row) row.userId = ownerId;
      return row;
    });
    // Foreign keys must point at something that exists.
    for (const rel of m.fields.filter((f) => f.kind === "object" && f.relationFromFields?.length && f.type !== "User")) {
      const fk = rel.relationFromFields![0];
      const ids = [...new Set(todo.map((r) => r[fk]).filter(Boolean))] as string[];
      if (!ids.length) continue;
      const found = new Set((await delegate(rel.type).findMany({ where: { id: { in: ids } }, select: { id: true } })).map((r) => r.id as string));
      const optional = !m.fields.find((f) => f.name === fk)?.isRequired;
      todo = todo.flatMap((r) => (!r[fk] || found.has(r[fk] as string) ? [r] : optional ? [{ ...r, [fk]: null }] : []));
    }
    // Files need their bytes: only rows whose file is in the zip are added, saved where new uploads go.
    if (m.name === "FileRecord") {
      const wanted = new Set(todo.map((r) => `files/${r.id}/`));
      const bytes = readZip(zipBytes, (n) => [...wanted].some((w) => n.startsWith(w)));
      const kept = [];
      for (const r of todo) {
        const name = Object.keys(bytes).find((n) => n.startsWith(`files/${r.id}/`));
        if (!name) continue;
        const stored = await putBytes({ name: String(r.fileName), mimeType: String(r.mimeType), folder: (r.folder as string | null) ?? null }, Buffer.from(bytes[name]), ownerId);
        kept.push({ ...r, ...stored, sha256: null });
      }
      todo = kept;
    }
    const { count } = todo.length ? await delegate(m.name).createMany({ data: todo, skipDuplicates: true }) : { count: 0 };
    result[m.name] = { added: count, skipped: list.length - count };
  }
  return result;
}
