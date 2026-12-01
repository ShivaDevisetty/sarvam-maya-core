// Reads a bank or card statement CSV in the browser (BatchCsvImportModal). Plain logic with no imports, checked by
// npm run check:statement. An unreadable date or amount becomes a `problem` on its row, never a guess.

export type DateOrder = "DMY" | "MDY";
export type MoneyOut = "negative" | "positive"; // how this statement writes money leaving the account
export type ColumnMap = { date: string; description: string; amount: string; credit: string; category: string; balance?: string };
export type StatementRow = {
  index: number;
  date: string | null;
  description: string;
  amount: number | null;
  type: "EXPENSE" | "INCOME" | null;
  category: string;
  problem: string | null;
};

// The whole file at once, so a quoted field can hold a comma or a line break.
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  endRow();
  return rows;
}

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function detectColumns(headers: string[]): ColumnMap {
  // Headers in English or Spanish, accents and case aside ("Descripción", "FECHA DE OPERACIÓN").
  const find = (...words: string[]) => headers.find((h) => words.some((w) => plain(h).includes(w))) ?? "";
  // A money column is never a date one ("Fecha de cargo", "Value Dt", "Charge date"): its dates would read as amounts.
  const words = (h: string) => plain(h.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " "));
  const money = (...names: string[]) => headers.find((h) => !/\b(date|dt|fecha)\b/.test(words(h)) && names.some((w) => plain(h).includes(w))) ?? "";
  const credit = money("credit", "deposit", "paid in", "money in", "abono");
  const debit = money("debit", "withdrawal", "paid out", "money out", "cargo", "retiro");
  return {
    date: find("date", "fecha", "posted", "time"),
    description: find("desc", "narration", "particular", "merchant", "payee", "memo", "details", "concepto", "detalle"),
    // Two columns only when both exist: a lone "Credit" column isn't the whole statement.
    amount: credit && debit ? debit : money("amount", "importe", "monto", "total", "charge", "debit", "value"),
    credit: credit && debit ? credit : "",
    category: find("category", "categoria"),
    // The running balance, when the statement prints one: it shows rows that are missing (statementGaps).
    balance: find("balance", "saldo"),
  };
}

// A signed amount from "$1,234.50", "(45.00)", "-₹90" or "1,200.00 Cr". `marked` says the text itself named the
// direction with Cr or Dr, which no sign setting should flip.
export function parseAmount(raw: string): { value: number; marked: boolean } | null {
  let text = raw.trim();
  if (!text) return null;
  const mark = /\b(cr|dr)\.?$/i.exec(text)?.[1]?.toLowerCase();
  const negative = /^\(.*\)$/.test(text) || /^[^\d]*-/.test(text) || /-$/.test(text);
  text = text.replace(/[^\d.,]/g, "");
  if (text.lastIndexOf(",") > text.lastIndexOf(".") && text.includes(".")) return null; // 1.234,56: not a format we can read safely
  text = text.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(text)) return null;
  const amount = Math.round(Number(text) * 100) / 100;
  if (mark) return { value: mark === "cr" ? amount : -amount, marked: true };
  return { value: negative ? -amount : amount, marked: false };
}

// A statement with no negative amounts at all lists charges as plain numbers (most card statements).
export function guessMoneyOut(amounts: string[]): MoneyOut {
  return amounts.some((a) => (parseAmount(a)?.value ?? 0) < 0) ? "negative" : "positive";
}

const NUMERIC_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/;

// null when every date reads both ways, as 01/02/2026 does.
export function detectDateOrder(dates: string[]): DateOrder | null {
  for (const date of dates) {
    const m = NUMERIC_DATE.exec(date.trim());
    if (m && Number(m[1]) > 12) return "DMY";
    if (m && Number(m[2]) > 12) return "MDY";
  }
  return null;
}

const SPANISH_MONTHS: Record<string, string> = { ene: "jan", abr: "apr", ago: "aug", dic: "dec", set: "sep" };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(year: number, month: number, day: number): string | null {
  const full = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(full, month - 1, day));
  if (date.getUTCFullYear() !== full || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

export function parseStatementDate(raw: string, order: DateOrder): string | null {
  // Spanish months read as English ones: "12 ene 2026", "12/ENE/2026", "12 de enero de 2026".
  const text = plain(raw.trim()).replace(/\bde\b/g, " ").replace(/\s+/g, " ").replace(/^(\d{1,2})[/.]([a-z]{3,})[/.]/, "$1 $2 ")
    .replace(/[a-z]{3,}/, (word) => SPANISH_MONTHS[word.slice(0, 3)] ?? word);
  let m = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})/.exec(text);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = NUMERIC_DATE.exec(text);
  if (m) {
    const [day, month] = order === "DMY" ? [m[1], m[2]] : [m[2], m[1]];
    return isoDate(Number(m[3]), Number(month), Number(day));
  }
  m = /^(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s,-]+(\d{2}|\d{4})\b/i.exec(text); // 12 Jan 2026, 12-Jan-26
  if (m && MONTHS.includes(m[2].toLowerCase())) return isoDate(Number(m[3]), MONTHS.indexOf(m[2].toLowerCase()) + 1, Number(m[1]));
  m = /^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{2}|\d{4})\b/i.exec(text); // Jan 12, 2026
  if (m && MONTHS.includes(m[1].toLowerCase())) return isoDate(Number(m[3]), MONTHS.indexOf(m[1].toLowerCase()) + 1, Number(m[2]));
  return null;
}

export function buildRows(
  headers: string[],
  cells: string[][],
  map: ColumnMap,
  options: { dateOrder: DateOrder; moneyOut: MoneyOut; latestDate: string },
): StatementRow[] {
  const at = (row: string[], column: string) => (column ? row[headers.indexOf(column)] ?? "" : "");
  return cells.map((row, index) => {
    const date = parseStatementDate(at(row, map.date), options.dateOrder);
    const description = at(row, map.description).replace(/\s+/g, " ").trim().slice(0, 120);
    const debit = parseAmount(at(row, map.amount));
    const credit = map.credit ? parseAmount(at(row, map.credit)) : null;

    let amount: number | null = null;
    let type: StatementRow["type"] = null;
    if (map.credit) {
      // Two columns: which one is filled gives the direction.
      if (credit && credit.value !== 0) { amount = Math.abs(credit.value); type = "INCOME"; }
      else if (debit && debit.value !== 0) { amount = Math.abs(debit.value); type = "EXPENSE"; }
    } else if (debit && debit.value !== 0) {
      amount = Math.abs(debit.value);
      const out = debit.marked || options.moneyOut === "negative" ? debit.value < 0 : debit.value > 0;
      type = out ? "EXPENSE" : "INCOME";
    }

    const problem = !date ? "Can't read the date"
      : date > options.latestDate ? "Date is too far ahead"
      : !description ? "No description"
      : amount === null ? "Can't read the amount"
      : null;
    return { index, date, description, amount, type, category: at(row, map.category), problem };
  });
}

// Category separation: money out only ever offers spending categories, money in only income ones.
export const categoriesFor = <C extends { isIncome: boolean }>(categories: C[], type: StatementRow["type"]) =>
  categories.filter((category) => category.isIncome === (type === "INCOME"));

// The first choice that fits this row, strongest first: a category meant for income can't file spending, so a pick
// made before the row changed type is passed over, and comes back if the row changes back.
export function firstAllowed(allowedIds: string[], choices: (string | undefined)[]) {
  return choices.find((id) => id !== undefined && allowedIds.includes(id));
}

// Same day and amount, and one description starts like the other: banks shorten descriptions differently.
export function isDuplicate(
  row: { date: string | null; amount: number | null; description: string },
  existing: { date: string; amount: number; description: string }[],
) {
  const start = (text: string) => text.toLowerCase().trim().slice(0, 8);
  return existing.some((tx) => tx.date === row.date && Math.abs(tx.amount - (row.amount ?? 0)) < 0.005 && start(tx.description) === start(row.description));
}

// What an imported row may be, for the person to decide (nothing is ticked, merged or changed by it):
// - transfer: one already recorded for this account in the same direction, or the other side on another own account;
//   the same amount, within three days.
// - refund: money in from a merchant paid in the 90 days before, at most what was paid (all or part of it).
// Each transaction is suggested once, nearest date first. `around` holds the account currency's own transactions.
export type AroundTx = { date: string; type: string; amount: number; description: string; accountId: string; toAccountId: string | null; accountName: string };
export type Suggestion = { kind: "refund" | "transfer"; date: string; amount: number; description: string; accountName: string };
const dayNumber = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000;

export function suggestMatches(rows: Pick<StatementRow, "index" | "date" | "type" | "amount" | "description" | "problem">[], around: AroundTx[], accountId: string) {
  const start = (text: string) => text.toLowerCase().trim().slice(0, 8);
  const used = new Set<object>();
  const found = new Map<number, Suggestion>();
  const readable = rows.filter((row) => !row.problem && row.date && row.amount && row.type);
  const inFile = readable.filter((row) => row.type === "EXPENSE")
    .map((row) => ({ date: row.date!, type: "EXPENSE", amount: row.amount!, description: row.description, accountId, toAccountId: null, accountName: "this file" }));
  for (const row of readable) {
    const apart = (other: { date: string }) => dayNumber(row.date!) - dayNumber(other.date);
    const pick = (kind: Suggestion["kind"], fits: AroundTx[]) => {
      const best = fits.filter((other) => !used.has(other)).sort((a, b) => Math.abs(apart(a)) - Math.abs(apart(b)))[0];
      if (!best) return false;
      used.add(best);
      found.set(row.index, { kind, date: best.date, amount: best.amount, description: best.description, accountName: best.accountName });
      return true;
    };
    const sameAmount = (other: AroundTx) => Math.abs(other.amount - row.amount!) < 0.005 && Math.abs(apart(other)) <= 3;
    const moved = around.filter((other) => sameAmount(other) && (other.type === "TRANSFER"
      ? (row.type === "EXPENSE" ? other.accountId : other.toAccountId) === accountId
      : other.accountId !== accountId && other.type !== row.type));
    if (pick("transfer", moved) || row.type !== "INCOME") continue;
    pick("refund", [...around, ...inFile].filter((other) => other.type === "EXPENSE" && other.accountId === accountId && apart(other) >= 0 && apart(other) <= 90
      && row.amount! <= other.amount + 0.005 && start(other.description) === start(row.description)));
  }
  return found;
}

// A card's statement lists your payment to it as money in. Imported like that it would count as income, and the bank's
// side as spending: it's a transfer between your own accounts. Words a card's own line uses for one, in English and
// Spanish; a refund, return or reward is money back, whatever else its line says. Only ever a suggestion on the row.
const REPAYMENT = /\b(e-?|bill|web|online|auto)?(payments?|pymts?|pmts?)\b|\bauto ?pay\b|\bbbps\b|\bdirect debit\b|\bpagos?\b/;
const MONEY_BACK = /\b(refund|revers|returns?\b|chargeback|cash ?back|reward|adjust|reembolso|devolucion|anulacion|cancelacion|contracargo|bonificacion|promocion|ajuste)/;
// "Abono" is how a Spanish statement writes a payment to the card, and also any other credit that says what it's for.
const OTHER_ABONO = /\b(puntos|recompensa|interes|aclaracion|descuento|tienda|compra|comercio|premio|regalo)/;
export function isCardRepayment(accountKind: string | undefined, row: { type: StatementRow["type"]; description: string }) {
  if (accountKind !== "CREDIT" || row.type !== "INCOME") return false;
  const line = plain(row.description);
  if (MONEY_BACK.test(line)) return false;
  // A provider's name isn't the word "pago".
  return REPAYMENT.test(line.replace(/mercado ?pago/g, " ")) || (/\babonos?\b/.test(line) && !OTHER_ABONO.test(line));
}

// Where the statement's own running balance doesn't follow from the row before it: rows are missing there, or one was
// read wrongly. Works oldest first or newest first (whichever explains more rows), and only between rows that both
// print a balance and could be read. A card's balance is what's owed, so it rises with spending; that's tried too.
export type Gap = { index: number; date: string; missing: number };
export function statementGaps(rows: Pick<StatementRow, "index" | "date" | "amount" | "type" | "problem">[], balances: string[]): Gap[] {
  const cents = (value: number) => Math.round(value * 100);
  const read = rows.flatMap((row) => {
    const balance = parseAmount(balances[row.index] ?? "");
    return !row.problem && row.date && row.amount !== null && row.type && balance ? [{ index: row.index, date: row.date, move: cents(row.type === "INCOME" ? row.amount : -row.amount), balance: cents(balance.value) }] : [];
  });
  if (read.length < 3) return [];
  const gapsWhen = (newestFirst: boolean, sign: 1 | -1) => read.slice(1).flatMap((row, i): Gap[] => {
    const before = read[i];
    // Oldest first: this balance is the last one plus this move. Newest first: the last balance is this one plus its move.
    const [from, to, move] = newestFirst ? [row.balance, before.balance, before.move] : [before.balance, row.balance, row.move];
    const off = to - from - sign * move;
    return off ? [{ index: newestFirst ? before.index : row.index, date: newestFirst ? before.date : row.date, missing: Math.abs(off) / 100 }] : [];
  });
  const best = ([[false, 1], [true, 1], [false, -1], [true, -1]] as const).map(([newest, sign]) => gapsWhen(newest, sign)).sort((a, b) => a.length - b.length)[0];
  // When nearly nothing follows, the column isn't a running balance (or the amounts are the wrong way round): no claim.
  return best.length > (read.length - 1) / 2 ? [] : best;
}
