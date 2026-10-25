// Turns OCR text (lib/ocr.ts) into form fields. Pure functions, no I/O; checked by scan.check.ts.
// Everything is a suggestion: the page fills the form and the user reviews it before saving.

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");
const year4 = (y: number) => (y >= 100 ? y : y < 50 ? 2000 + y : 1900 + y);

function ymd(y: number, m: number, d: number): string | null {
  const year = year4(y);
  if (m < 1 || m > 12 || d < 1 || d > 31 || year < 1900 || year > 2100) return null;
  const date = new Date(Date.UTC(year, m - 1, d));
  return date.getUTCMonth() === m - 1 ? `${year}-${pad(m)}-${pad(d)}` : null; // rejects 31 Feb
}

type FoundDate = { date: string; index: number };

// Every date in the text. `dayFirst` settles 03/04/2030 (India and most of the world: 3 April; US: March 4).
export function findDates(text: string, dayFirst: boolean): FoundDate[] {
  const found: FoundDate[] = [];
  const add = (date: string | null, index: number) => { if (date && !found.some((f) => f.index === index)) found.push({ date, index }); };
  const mon = "(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?";
  for (const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) add(ymd(+m[1], +m[2], +m[3]), m.index!);
  for (const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g)) {
    const [a, b] = [+m[1], +m[2]];
    const dayFirstHere = a > 12 ? true : b > 12 ? false : dayFirst;
    add(dayFirstHere ? ymd(+m[3], b, a) : ymd(+m[3], a, b), m.index!);
  }
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})[ \\-/]*${mon}[ \\-/,]*(\\d{4}|\\d{2})\\b`, "gi"))) add(ymd(+m[3], MONTHS[m[2].toLowerCase()], +m[1]), m.index!);
  for (const m of text.matchAll(new RegExp(`\\b${mon}[ .]*(\\d{1,2}),?[ ]+(\\d{4})\\b`, "gi"))) add(ymd(+m[3], MONTHS[m[1].toLowerCase()], +m[2]), m.index!);
  return found.sort((a, b) => a.index - b.index);
}

// The words just before a date (same line, or the line above when the date sits alone under its label).
function labelBefore(text: string, index: number) {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1;
  const sameLine = text.slice(lineStart, index);
  if (/[a-z]{2}/i.test(sameLine)) return sameLine.slice(-40);
  const prevStart = text.lastIndexOf("\n", lineStart - 2) + 1;
  return text.slice(prevStart, lineStart).slice(-60);
}

const EXPIRY = /\b(exp(iry|ires|iration)?|valid\s*(till|until|upto|up to|thru|through)|date\s*of\s*expiry|expiry\s*date|end\s*date)\b/i;
const ISSUE = /\b(iss(ue|ued)?|date\s*of\s*issue|doi|issue\s*date|start\s*date)\b/i;
const BIRTH = /\b(birth|dob|born)\b/i;

export type IdScan = { type: string | null; number: string | null; issueDate: string | null; expiryDate: string | null; fromMrz: boolean };

// Passport machine-readable zone (ICAO 9303 TD3, two lines of 44): the most reliable source when present.
function readMrz(text: string): IdScan | null {
  const lines = text.toUpperCase().split("\n").map((l) => l.replace(/\s+/g, "").replace(/[«]/g, "<"));
  const i = lines.findIndex((l) => /^[A-Z0-9<]{9}[0-9<][A-Z<]{3}\d{6}[0-9<][MFX<]\d{6}/.test(l));
  if (i < 0) return null;
  const line = lines[i];
  const yy = (s: string) => ({ y: +s.slice(0, 2), m: +s.slice(2, 4), d: +s.slice(4, 6) });
  const exp = yy(line.slice(21, 27));
  const number = line.slice(0, 9).replace(/<+/g, "");
  return { type: /^P</.test(lines[i - 1] ?? "") || /PASSPORT/.test(text.toUpperCase()) ? "Passport" : null, number: number || null, issueDate: null, expiryDate: ymd(2000 + exp.y, exp.m, exp.d), fromMrz: true };
}

const TYPES: [RegExp, string][] = [
  [/passport/i, "Passport"],
  [/income\s*tax|permanent\s*account/i, "PAN Card"],
  [/aadhaa?r|unique\s*identification/i, "Aadhar"],
  [/driv(er'?s?|ing)\s*licen[cs]e|\bDL\b/i, "Driver's License"],
  [/permanent\s*resident|green\s*card/i, "Green Card"],
  [/\bvisa\b/i, "Visa"],
  [/health|insurance|member\s*id/i, "Health Insurance"],
  [/social\s*security/i, "Social Security"],
];

export function parseIdDocument(text: string, dayFirst: boolean): IdScan {
  const mrz = readMrz(text);
  const type = TYPES.find(([re]) => re.test(text))?.[1] ?? null;
  const dates = findDates(text, dayFirst).map((d) => ({ ...d, label: labelBefore(text, d.index) })).filter((d) => !BIRTH.test(d.label));
  const expiry = dates.find((d) => EXPIRY.test(d.label))?.date ?? null;
  const issue = dates.find((d) => ISSUE.test(d.label))?.date ?? null;
  // No labels at all: the latest date is usually the expiry, the earliest the issue date.
  const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date));
  const guessExpiry = !expiry && sorted.length >= 2 ? sorted[sorted.length - 1].date : null;
  const guessIssue = !issue && sorted.length >= 2 ? sorted[0].date : null;

  const upper = text.toUpperCase();
  const number =
    upper.match(/\b[A-Z]{5}\d{4}[A-Z]\b/)?.[0] ?? // PAN
    upper.match(/\b\d{4}\s\d{4}\s\d{4}\b/)?.[0] ?? // Aadhaar, printed in groups of four
    upper.match(/(?:LICEN[CS]E|DL|CARD|ID|PASSPORT|DOCUMENT|MEMBER)\s*(?:NO|NUMBER|NUM|#)?\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{4,19})\b/)?.[1] ??
    upper.match(/\b[A-Z]\d{7}\b/)?.[0] ?? // Indian passport style
    null;

  return {
    type: mrz?.type ?? type,
    number: mrz?.number ?? number,
    issueDate: issue ?? guessIssue,
    expiryDate: mrz?.expiryDate ?? expiry ?? guessExpiry,
    fromMrz: !!mrz,
  };
}

export type ReceiptScan = { merchant: string | null; amount: number | null; currency: "USD" | "INR" | null; date: string | null };

const MONEY = /(?:[$₹]|rs\.?|inr|usd)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{2})?|\d+\.\d{2})\b/gi;
const toNumber = (s: string) => Number(s.replace(/,/g, ""));

export function parseReceipt(text: string, dayFirst: boolean): ReceiptScan {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const amountsIn = (line: string) => [...line.matchAll(MONEY)].map((m) => toNumber(m[1])).filter((n) => n > 0);
  // The last "total" line that isn't a subtotal or a tax line wins; otherwise the largest amount on the receipt.
  const totalLine = [...lines].reverse().find((l) => /(grand\s*total|\btotal\b|amount\s*(due|paid)|balance\s*due|net\s*(amount|payable)|to\s*pay)/i.test(l) && !/sub\s*-?\s*total|total\s*(tax|savings|discount|items|qty)/i.test(l) && amountsIn(l).length);
  const amount = totalLine ? amountsIn(totalLine).pop()! : Math.max(0, ...lines.flatMap(amountsIn)) || null;
  const currency = /₹|\brs\.?\s*\d|\binr\b/i.test(text) ? "INR" : /\$|\busd\b/i.test(text) ? "USD" : null;
  const date = findDates(text, dayFirst)[0]?.date ?? null;
  // The shop's name is normally the first line with real words (skipping "RECEIPT" / "TAX INVOICE" headers; a leading "Welcome to" is dropped).
  const merchantLine = lines.slice(0, 6).find((l) => /[a-z]{3}/i.test(l) && !/^(tax\s*)?(receipt|invoice|bill)\b|^thank|^\W*$/i.test(l) && (l.match(/\d/g) ?? []).length < l.length / 3);
  const merchant = merchantLine ? merchantLine.replace(/^welcome\s+to\s+/i, "").replace(/[^\w&'.,\- ]+/g, "").trim().slice(0, 80) || null : null;
  return { merchant, amount, currency, date };
}

// Day-first unless the browser is set to a month-first locale (en-US and a few others).
export const dayFirstLocale = () => !/^en-(US|PH|CA)$|^en$/i.test(typeof navigator === "undefined" ? "" : navigator.language);
