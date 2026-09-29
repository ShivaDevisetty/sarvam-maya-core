import { unlink } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/fieldCrypto";
import { ACCOUNT_SECTIONS, BALANCE_KEY, SECTIONS, SNAPSHOT_SECTIONS, cashflowState, type Field, type SectionConfig, type SectionKey, type SnapshotSection } from "@/lib/bankingSections";

export const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";

export async function getBankingUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const userId = (session.user as any).id as string;
  const role = (session.user as any).role;

  const allowed = await canAccessModule(userId, role, "BANKING", needsWrite);
  if (!allowed) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId), actorId: userId }; // actorId: the signed-in account (password checks)
}

export const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export function getSection(name: string): SectionConfig | null {
  return Object.prototype.hasOwnProperty.call(SECTIONS, name) ? SECTIONS[name as SectionKey] : null;
}

// The Prisma delegate for each section. Typed loosely on purpose: the generic routes are shared by six models.
export const delegates: Record<SectionKey, any> = {
  accounts: prisma.bankAccount,
  cards: prisma.creditCard,
  loans: prisma.loan,
  investments: prisma.investmentAccount,
  cash: prisma.cashHolding,
  transactions: prisma.transaction,
  cashflow: prisma.cashflowEntry,
};

// Extra relations a section's list and DTO need.
export const SECTION_INCLUDE: Partial<Record<SectionKey, object>> = {
  cashflow: { payments: { orderBy: { paidOn: "asc" } } },
};

const cap = (text: string) => text[0].toUpperCase() + text.slice(1);
const isEmpty = (raw: unknown) => raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "");

// "<section>:<id>" -> true when that record exists and belongs to the user
export async function ownsRef(userId: string, ref: string) {
  const [section, id, ...rest] = ref.split(":");
  if (rest.length || !id || !ACCOUNT_SECTIONS.includes(section as SectionKey)) return false;
  return Boolean(await delegates[section as SectionKey].findFirst({ where: { id, userId }, select: { id: true } }));
}

function cleanField(field: Field, raw: unknown): { value?: unknown; error?: string } {
  const fail = (message: string) => ({ error: `${field.label}: ${message}` });
  const text = typeof raw === "string" ? raw.trim() : raw;

  switch (field.kind) {
    case "text": case "longtext": case "url": {
      if (typeof text !== "string") return fail("must be text");
      if (text.length > (field.kind === "longtext" ? 1000 : field.kind === "url" ? 200 : 120)) return fail("is too long");
      if (field.kind === "url") {
        try { if (!["http:", "https:"].includes(new URL(text).protocol)) return fail("must start with http:// or https://"); } catch { return fail("is not a valid web address"); }
      }
      return { value: text };
    }
    case "last4": return typeof text === "string" && /^\d{4}$/.test(text) ? { value: text } : fail("must be exactly 4 digits");
    case "expiry": return typeof text === "string" && /^(0[1-9]|1[0-2])\/\d{2}$/.test(text) ? { value: text } : fail("must look like MM/YY");
    case "currency": {
      const code = typeof text === "string" ? text.toUpperCase() : "";
      return /^[A-Z]{3}$/.test(code) ? { value: code } : fail("must be a 3-letter code, e.g. USD");
    }
    case "money": case "percent": {
      const number = typeof text === "string" ? Number(text) : text;
      if (typeof number !== "number" || !Number.isFinite(number) || Math.abs(number) >= 1e12) return fail("must be a valid number");
      if (number < 0 && !field.negative) return fail("cannot be negative");
      if (field.kind === "percent") return number > 100 ? fail("must be between 0 and 100") : { value: Math.round(number * 1000) / 1000 };
      return { value: Math.round(number * 100) / 100 };
    }
    case "number": {
      const number = typeof text === "string" ? Number(text) : text;
      if (typeof number !== "number" || !Number.isFinite(number)) return fail("must be a number");
      if (number < 0 && !field.negative) return fail("cannot be negative");
      if (Math.abs(number) > (field.max ?? 1e6)) return fail(`must be at most ${field.max ?? 1e6}`);
      if (field.int && !Number.isInteger(number)) return fail("must be a whole number");
      return { value: Math.round(number * 1000) / 1000 };
    }
    case "day": {
      const number = typeof text === "string" ? Number(text) : text;
      return Number.isInteger(number) && (number as number) >= 1 && (number as number) <= 31 ? { value: number } : fail("must be a day from 1 to 31");
    }
    case "date": {
      const date = typeof text === "string" && /^\d{4}-\d{2}-\d{2}/.test(text) ? new Date(text) : null;
      return date && !Number.isNaN(date.getTime()) && date.getUTCFullYear() >= 1900 && date.getUTCFullYear() <= 2200 ? { value: date } : fail("is not a valid date");
    }
    case "select": return field.options?.some((option) => option.value === text) ? { value: text } : fail("is not a valid choice");
    default: return fail("is not supported");
  }
}

// Validate a request body against a section's fields. Locked fields are encrypted here and written to <key>Enc.
// Shared with Fitness, whose sections use neither locked fields nor account links.
export async function cleanBody(cfg: SectionConfig<string>, body: Record<string, unknown>, userId: string, partial: boolean) {
  const data: Record<string, unknown> = {};

  for (const field of cfg.fields) {
    if (partial && !(field.key in body)) continue;
    const raw = body[field.key];

    if (field.kind === "secret") {
      if (typeof raw === "string" && raw.trim()) {
        if (raw.trim().length > 64) return { error: `${field.label}: is too long` };
        data[`${field.key}Enc`] = encryptField(raw.trim());
      } else if (raw === null && partial) data[`${field.key}Enc`] = null; // explicit clear
      continue;
    }

    if (field.kind === "accountRef") {
      if (isEmpty(raw)) data[field.key] = null;
      else if (typeof raw === "string" && (await ownsRef(userId, raw))) data[field.key] = raw;
      else return { error: `${field.label}: pick one of your own accounts` };
      continue;
    }

    if (isEmpty(raw)) {
      if (field.default !== undefined && !partial) data[field.key] = field.default;
      else if (field.required) return { error: `${field.label} is required` };
      else data[field.key] = null;
      continue;
    }

    const result = cleanField(field, raw);
    if (result.error) return { error: result.error };
    data[field.key] = result.value;
  }

  const { startDate, endDate } = data as { startDate?: Date; endDate?: Date };
  if (startDate && endDate && endDate < startDate) return { error: "End date cannot be earlier than the start date" };
  return { data };
}

// What the browser receives: numbers instead of Decimals, no ciphertext, and a has<Field> flag per locked field.
export function toDto(cfg: SectionConfig<string>, row: Record<string, any>) {
  const out: Record<string, unknown> = { id: row.id, createdAt: row.createdAt, lastUpdated: row.lastUpdated ?? row.updatedAt ?? null };
  for (const field of cfg.fields) {
    if (field.kind === "secret") { out[`has${cap(field.key)}`] = Boolean(row[`${field.key}Enc`]); continue; }
    const value = row[field.key];
    out[field.key] = value && typeof value === "object" && "toNumber" in value ? value.toNumber() : value ?? null;
  }
  if (cfg.key === "cashflow" && Array.isArray(row.payments)) {
    const payments = row.payments.map((p: any) => ({ id: p.id, amount: Number(p.amount), paidOn: p.paidOn.toISOString().slice(0, 10), note: p.note }));
    const dueDate = row.dueDate ? row.dueDate.toISOString().slice(0, 10) : null;
    Object.assign(out, { payments }, cashflowState(Number(row.amount), payments, dueDate, todayUtc()));
  }
  return out;
}

export const todayUtc = () => new Date().toISOString().slice(0, 10);
const monthStart = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };
export const isSnapshotSection = (key: string): key is SnapshotSection => (SNAPSHOT_SECTIONS as readonly string[]).includes(key);

// Write (or overwrite) this month's snapshot for one record. createdAt doubles as "last captured".
export async function snapshotRecord(userId: string, section: SnapshotSection, row: Record<string, any>) {
  const recordRef = `${section}:${row.id}`;
  const capturedOn = monthStart();
  const balance = row[BALANCE_KEY[section]];
  await prisma.balanceSnapshot.upsert({
    where: { userId_recordRef_capturedOn: { userId, recordRef, capturedOn } },
    update: { balance, currency: row.currency, createdAt: new Date() },
    create: { userId, recordRef, section, currency: row.currency, balance, capturedOn },
  });
}

// Make this month's snapshots mirror the live records: one per record (upserted), and none for records that are gone.
// Called on every snapshots read (no cron in this stack), so records added or removed outside the Banking API,
// e.g. by a seed, a restore or a direct SQL edit, show up in net worth and the dashboard Savings straight away.
// ponytail: one upsert per record per read; fine for a household's few dozen records, batch it if that grows.
export async function captureSnapshots(userId: string) {
  const refs: string[] = [];
  for (const section of SNAPSHOT_SECTIONS) {
    const rows = await delegates[section].findMany({ where: { userId } });
    for (const row of rows) { await snapshotRecord(userId, section, row); refs.push(`${section}:${row.id}`); }
  }
  await prisma.balanceSnapshot.deleteMany({ where: { userId, capturedOn: monthStart(), recordRef: { notIn: refs } } });
}

// A deleted record drops out of this month's figures; earlier months keep their history.
export async function dropCurrentSnapshot(userId: string, section: SnapshotSection, id: string) {
  await prisma.balanceSnapshot.deleteMany({ where: { userId, recordRef: `${section}:${id}`, capturedOn: monthStart() } });
}

export function documentPath(providerPath: string) {
  const root = path.resolve(storageRoot);
  const absolute = path.resolve(root, providerPath);
  const relative = path.relative(root, absolute);
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative) ? absolute : null;
}

// Delete documents (file and row) for a user, e.g. when the record they belong to is deleted.
// Fitness keeps its documents in their own table (healthDocument) under the same storage root.
export async function removeDocuments(userId: string, where: { id?: string; ownerRef?: string }, table: "financialDocument" | "healthDocument" = "financialDocument") {
  const delegate = prisma[table] as any;
  const docs: { id: string; providerPath: string }[] = await delegate.findMany({ where: { userId, ...where } });
  for (const doc of docs) {
    const absolute = documentPath(doc.providerPath);
    if (absolute) await unlink(absolute).catch(() => undefined);
  }
  await delegate.deleteMany({ where: { id: { in: docs.map((doc) => doc.id) } } });
}

// ponytail: in-memory attempt limit for revealing locked fields; resets on restart. Move to the DB if this ever runs multi-instance.
const attempts = new Map<string, { count: number; resetAt: number }>();
export function revealAllowed(userId: string, failed = false) {
  const now = Date.now();
  const entry = attempts.get(userId);
  if (!entry || entry.resetAt < now) {
    if (failed) attempts.set(userId, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (failed) entry.count += 1;
  return entry.count < 5;
}
