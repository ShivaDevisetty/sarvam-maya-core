// One CSV cell for every export (Cashflow's /api/expenses/export, Settings' /api/export/csv). Quoted when it holds a
// comma, quote or line break. Text a spreadsheet would run as a formula (= + - @ tab or carriage return at the start,
// OWASP "CSV Injection") gets a leading apostrophe; numbers and dates are left as they are, so -12.5 stays a number.
// No @/ imports: csvCell.check.ts runs under plain ts-node.
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
