// Statement CSV parsing: run with npm run check:statement
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isCardRepayment, statementGaps, buildRows, categoriesFor, detectColumns, detectDateOrder, firstAllowed, guessMoneyOut, isDuplicate, parseAmount, suggestMatches, parseCsv, parseStatementDate } from "./statementCsv";

// Quotes, commas, line breaks, delimiters, byte order mark.
assert.deepEqual(parseCsv('﻿Date,Desc,Amount\r\n01/02/2026,"Rent, Jan",-900\r\n\r\n'), [["Date", "Desc", "Amount"], ["01/02/2026", "Rent, Jan", "-900"]]);
assert.deepEqual(parseCsv('a,b\n"line\nbreak","say ""hi"""'), [["a", "b"], ["line\nbreak", 'say "hi"']]);
assert.deepEqual(parseCsv("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
assert.deepEqual(parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);

// Amounts.
const value = (raw: string) => parseAmount(raw)?.value;
assert.equal(value("$1,234.50"), 1234.5);
assert.equal(value("-45.00"), -45);
assert.equal(value("(45.00)"), -45);
assert.equal(value("45.00-"), -45);
assert.equal(value("₹1,20,000.50"), 120000.5);
assert.equal(value("-₹90"), -90);
assert.equal(value("1,200.00 Cr"), 1200);
assert.equal(value("1,200.00 Dr"), -1200);
assert.equal(parseAmount("1,200.00 DR")?.marked, true);
assert.equal(parseAmount("abc"), null);
assert.equal(parseAmount(""), null);
assert.equal(parseAmount("1.234,56"), null, "European format is refused, not misread as 1.23");

// Dates: an ambiguous date follows the order; Indian and US statements differ.
assert.equal(detectDateOrder(["01/02/2026", "25/02/2026"]), "DMY");
assert.equal(detectDateOrder(["01/02/2026", "02/25/2026"]), "MDY");
assert.equal(detectDateOrder(["01/02/2026"]), null);
assert.equal(parseStatementDate("01/02/2026", "DMY"), "2026-02-01");
assert.equal(parseStatementDate("01/02/2026", "MDY"), "2026-01-02");
assert.equal(parseStatementDate("31-12-25", "DMY"), "2025-12-31");
assert.equal(parseStatementDate("2026-03-04 10:00:00", "MDY"), "2026-03-04");
assert.equal(parseStatementDate("12 Jan 2026", "MDY"), "2026-01-12");
assert.equal(parseStatementDate("12-Jan-26", "MDY"), "2026-01-12");
assert.equal(parseStatementDate("January 12, 2026", "DMY"), "2026-01-12");
assert.equal(parseStatementDate("31/02/2026", "DMY"), null, "no such day");
assert.equal(parseStatementDate("soon", "DMY"), null);

// Columns: Chase-style one amount, HDFC-style two.
assert.equal(detectColumns(["Transaction Date", "Description", "Amount"]).amount, "Amount");
const hdfc = detectColumns(["Date", "Narration", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"]);
assert.equal(hdfc.description, "Narration");
assert.equal(hdfc.amount, "Withdrawal Amt.");
assert.equal(hdfc.credit, "Deposit Amt.");

// Money-out direction: the card statement that lists purchases as positive numbers must not become income.
assert.equal(guessMoneyOut(["45.00", "12.00"]), "positive");
assert.equal(guessMoneyOut(["-45.00", "2000"]), "negative");
const options = { dateOrder: "MDY" as const, latestDate: "2026-12-31" };
const one = { date: "Date", description: "Desc", amount: "Amount", credit: "", category: "" };
const headers = ["Date", "Desc", "Amount"];
const card = buildRows(headers, [["01/15/2026", "Uber", "45.00"], ["01/16/2026", "Payment", "-500.00"]], one, { ...options, moneyOut: "positive" });
assert.deepEqual([card[0].type, card[0].amount], ["EXPENSE", 45]);
assert.deepEqual([card[1].type, card[1].amount], ["INCOME", 500]);
const bank = buildRows(headers, [["01/15/2026", "Uber", "-45.00"], ["01/16/2026", "Salary", "2000"]], one, { ...options, moneyOut: "negative" });
assert.deepEqual([bank[0].type, bank[1].type], ["EXPENSE", "INCOME"]);
const marked = buildRows(headers, [["01/15/2026", "Refund", "20.00 Cr"], ["01/15/2026", "Shop", "20.00 Dr"]], one, { ...options, moneyOut: "positive" });
assert.deepEqual([marked[0].type, marked[1].type], ["INCOME", "EXPENSE"], "Cr and Dr win over the setting");

const two = { date: "Date", description: "Desc", amount: "Out", credit: "In", category: "" };
const split = buildRows(["Date", "Desc", "Out", "In"], [["01/15/2026", "ATM", "500.00", ""], ["01/16/2026", "Salary", "", "9,000.00"]], two, { ...options, moneyOut: "negative" });
assert.deepEqual([split[0].type, split[0].amount, split[1].type, split[1].amount], ["EXPENSE", 500, "INCOME", 9000]);

// A row that can't be read says why, and never gets today's date or a guessed amount.
const bad = buildRows(headers, [["soon", "Uber", "45"], ["01/15/2026", "", "45"], ["01/15/2026", "Uber", "abc"], ["01/15/2030", "Uber", "45"], ["01/15/2026", "Zero", "0"]], one, { ...options, moneyOut: "positive" });
assert.deepEqual(bad.map((r) => r.problem), ["Can't read the date", "No description", "Can't read the amount", "Date is too far ahead", "Can't read the amount"]);

// Duplicates.
const seen = [{ date: "2026-01-15", amount: 45, description: "UBER TRIP 123" }];
assert.equal(isDuplicate({ date: "2026-01-15", amount: 45, description: "Uber Trip 999" }, seen), true);
assert.equal(isDuplicate({ date: "2026-01-16", amount: 45, description: "Uber Trip 999" }, seen), false);
assert.equal(isDuplicate({ date: "2026-01-15", amount: 46, description: "Uber Trip 999" }, seen), false);
assert.equal(isDuplicate({ date: "2026-01-15", amount: 45, description: "Lyft ride" }, seen), false);

// Category separation: each direction of money offers only its own categories.
const both = [{ id: "food", isIncome: false }, { id: "salary", isIncome: true }, { id: "rent", isIncome: false }];
assert.deepEqual(categoriesFor(both, "EXPENSE").map((c) => c.id), ["food", "rent"]);
assert.deepEqual(categoriesFor(both, "INCOME").map((c) => c.id), ["salary"]);
assert.deepEqual(categoriesFor(both, null).map((c) => c.id), ["food", "rent"], "a row with no type yet is not income");

// A category picked on the row beats the automatic ones, unless it no longer fits the row.
assert.equal(firstAllowed(["food", "rent"], ["rent", "food"]), "rent", "your pick wins");
assert.equal(firstAllowed(["food", "rent"], [undefined, "food"]), "food", "no pick: the automatic match");
assert.equal(firstAllowed(["food"], ["salary", undefined, "food"]), "food", "an income category can't file spending");
assert.equal(firstAllowed(["food"], [undefined, "salary"]), undefined, "nothing fits: the fallback takes over");
const pick = ["food"];
assert.equal(firstAllowed(["salary"], pick), undefined, "a row that flips to income drops its spending pick");
assert.equal(firstAllowed(["food", "rent"], pick), "food", "and gets it back if it flips again");

// Suggestions for the review (never applied on their own): a refund of an earlier purchase, or an own-account transfer.
const line = (index: number, date: string, type: "EXPENSE" | "INCOME", amount: number, description: string) => ({ index, date, type, amount, description, problem: null });
const tx = (over: object) => ({ date: "2026-11-10", type: "EXPENSE", amount: 500, description: "AMAZON PAY", accountId: "a", toAccountId: null, accountName: "HDFC", ...over });
const suggested = (rows: ReturnType<typeof line>[], around: ReturnType<typeof tx>[]) => [...suggestMatches(rows, around, "a")].map(([i, s]) => [i, s.kind, s.date]);
assert.deepEqual(suggested([line(0, "2026-11-20", "INCOME", 500, "AMAZON PAY REFUND")], [tx({})]), [[0, "refund", "2026-11-10"]]);
assert.deepEqual(suggested([line(0, "2026-11-20", "INCOME", 120, "Amazon Pay")], [tx({})]), [[0, "refund", "2026-11-10"]], "part of it");
assert.deepEqual(suggested([line(0, "2026-11-20", "INCOME", 501, "AMAZON PAY")], [tx({})]), [], "more than was paid");
assert.deepEqual(suggested([line(0, "2026-11-09", "INCOME", 500, "AMAZON PAY")], [tx({})]), [], "before the purchase");
assert.deepEqual(suggested([line(0, "2026-11-20", "INCOME", 500, "SALARY")], [tx({})]), [], "someone else");
assert.deepEqual(suggested([line(0, "2026-11-01", "EXPENSE", 90, "MYNTRA"), line(1, "2026-11-05", "INCOME", 90, "MYNTRA")], []), [[1, "refund", "2026-11-01"]], "both in this file");
// Two refunds, one purchase: only one is offered.
assert.equal(suggested([line(0, "2026-11-20", "INCOME", 500, "AMAZON PAY"), line(1, "2026-11-21", "INCOME", 500, "AMAZON PAY")], [tx({})]).length, 1);
// Transfers: already recorded as one, or the other side on another own account, within three days.
const toB = tx({ type: "TRANSFER", amount: 3000, description: "Savings", toAccountId: "b" });
assert.deepEqual(suggested([line(0, "2026-11-11", "EXPENSE", 3000, "IMPS TO SELF")], [toB]), [[0, "transfer", "2026-11-10"]]);
assert.deepEqual(suggested([line(0, "2026-11-11", "INCOME", 3000, "IMPS")], [toB]), [], "the wrong direction");
assert.deepEqual(suggested([line(0, "2026-11-14", "EXPENSE", 3000, "IMPS")], [toB]), [], "four days apart");
assert.deepEqual(suggested([line(0, "2026-11-11", "EXPENSE", 3000, "IMPS")], [tx({ type: "INCOME", amount: 3000, accountId: "b" })]), [[0, "transfer", "2026-11-10"]]);
assert.deepEqual(suggested([{ ...line(0, "2026-11-20", "INCOME", 500, "AMAZON PAY"), problem: "x" as never }], [tx({})]), [], "an unreadable row");
// Whole statements in each region's layout (made up: lib/fixtures/statements), read the way the import window does.
const read = (file: string, order: "DMY" | "MDY") => {
  const [head, ...body] = parseCsv(readFileSync(join(__dirname, "fixtures/statements", file), "utf8"));
  const map = detectColumns(head);
  const column = (name: string) => body.map((r) => r[head.indexOf(name)] ?? "");
  const parsed = buildRows(head, body, map, { dateOrder: detectDateOrder(column(map.date)) ?? order, moneyOut: guessMoneyOut(column(map.amount)), latestDate: "2027-12-31" });
  return { map, head, body, rows: parsed, balances: map.balance ? column(map.balance) : [] };
};
const upi = read("india-upi.csv", "DMY");
assert.deepEqual([upi.map.description, upi.map.amount, upi.map.credit, upi.map.balance], ["Narration", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"]);
assert.deepEqual(upi.rows.map((r) => r.problem), [null, null, null, null, null, null]);
assert.deepEqual(upi.rows.map((r) => [r.date, r.type, r.amount]), [["2026-11-01", "EXPENSE", 450], ["2026-11-02", "EXPENSE", 320.5], ["2026-11-03", "INCOME", 85000], ["2026-11-04", "EXPENSE", 22000], ["2026-11-05", "INCOME", 450], ["2026-11-06", "EXPENSE", 12400]]);
const spei = read("mexico-spei.csv", "DMY");
assert.deepEqual(spei.map, { date: "Fecha", description: "Concepto", amount: "Cargo", credit: "Abono", category: "", balance: "Saldo" });
assert.deepEqual(spei.rows.map((r) => [r.date, r.type, r.amount]), [["2026-11-28", "EXPENSE", 1500], ["2026-11-29", "INCOME", 12000], ["2026-11-30", "EXPENSE", 4200], ["2026-12-01", "EXPENSE", 89.5]]);
const es = read("spanish.csv", "DMY");
assert.deepEqual([es.map.date, es.map.description, es.map.amount, es.map.balance], ["Fecha de operación", "Descripción", "Importe", "Saldo"]);
assert.deepEqual(es.rows.map((r) => [r.date, r.type]), [["2026-01-02", "EXPENSE"], ["2026-08-05", "INCOME"], ["2026-12-12", "EXPENSE"]]);
for (const [raw, day] of [["15 ene 2026", "2026-01-15"], ["15 abr 2026", "2026-04-15"], ["15-dic-26", "2026-12-15"], ["3 de septiembre de 2026", "2026-09-03"], ["3 set 2026", "2026-09-03"], ["3 mayo 2026", "2026-05-03"], ["15 Dec 2026", "2026-12-15"], ["31 feb 2026", null]] as const) assert.equal(parseStatementDate(raw, "DMY"), day, raw);

// A column of dates is never the money column, whatever else its name says.
const dated = detectColumns(["Fecha operación", "Fecha cargo", "Concepto", "Cargo", "Abono", "Saldo"]);
assert.deepEqual([dated.date, dated.amount, dated.credit], ["Fecha operación", "Cargo", "Abono"]);
for (const head of ["Charge date", "charge_date", "ChargeDate", "chargeDate", "value_dt", "fecha_cargo"]) assert.equal(detectColumns(["posted_date", "description", head, "charge"]).amount, "charge", head);
assert.equal(detectColumns(["Date", "Narration", "Value Dt", "Value"]).amount, "Value");

// A payment to the card is told from a refund, and only on a card.
const cardStatement = read("credit-card.csv", "MDY");
assert.deepEqual(cardStatement.rows.map((r) => isCardRepayment("CREDIT", r)), [false, true, false, true]);
assert.ok(cardStatement.rows.every((r) => !isCardRepayment("DEBIT", r)));
const moneyIn = (description: string) => isCardRepayment("CREDIT", { type: "INCOME", description });
for (const text of ["PAYMENT RECEIVED - THANK YOU", "BBPS PAYMENT", "UPI PAYMENT", "NEFT PAYMENT 000", "Autopay", "PAGO RECIBIDO GRACIAS", "SU PAGO - GRACIAS", "ABONO A SU TARJETA", "CAPITAL ONE MOBILE PYMT", "ONLINE PMT", "PAYMENT", "AUTOPAYMENT", "EPAYMENT", "E-PAYMENT", "BILLPAYMENT", "ONLINEPAYMENT THANK YOU", "PAGO EN LÍNEA", "PAGO SPEI", "PAGO AUTOMÁTICO", "PAGO GRACIAS", "ABONO EN LINEA", "TU PAGO", "PAGO RECIBIDO MERCADO PAGO", "PAYMENT MERCADO PAGO", "ABONO POR TRANSFERENCIA", "ABONO", "SU ABONO - GRACIAS", "ABONO RECIBIDO", "ABONO A LA TARJETA", "ABONO EN EFECTIVO", "ABONO INTERBANCARIO", "ABONO - GRACIAS", "ABONO 1234", "ABONO.", "ABONO  RECIBIDO", "ABONO POR SPEI", "ABONO A MI TARJETA", "ABONO BANCA EN LINEA", "PAGO PARA NO GENERAR INTERESES", "PAGO RECIBIDO PUNTOS DE VENTA"]) assert.ok(moneyIn(text), text);
for (const text of ["SAMPLE STORE REFUND", "CASHBACK", "SWIGGY", "PAYTM MALL RETURN", "REEMBOLSO TIENDA", "REWARD CREDIT", "REFUND ONLINE PAYMENT AMAZON", "UPI PAYMENT REFUND", "PAYMENT REVERSAL", "DEVOLUCIÓN PAGO TIENDA", "CASH BACK PAYMENT", "MERCADO PAGO TIENDA", "ABONO POR BONIFICACION", "REVERSO PAGO", "REVERSIÓN PAGO RECIBIDO", "ANULACIÓN DE PAGO", "PAYMENT ADJUSTMENT", "ABONO POR CANCELACION COMPRA", "ABONO CONTRACARGO TIENDA", "MERCADOPAGO TIENDA", "ABONO PROMOCIÓN", "ABONO POR ACLARACION TIENDA", "ABONO RECOMPENSAS", "ABONO INTERESES A SU CUENTA", "ABONO TIENDA"]) assert.equal(moneyIn(text), false, text);
assert.equal(isCardRepayment("CREDIT", { type: "EXPENSE", description: "PAYMENT THANK YOU" }), false);

// Rows missing from a statement show in its running balance, oldest or newest first; a whole statement shows none.
for (const s of [upi, spei, es]) assert.deepEqual(statementGaps(s.rows, s.balances), [], "complete");
const without = (s: typeof upi, drop: number) => { const rows = s.rows.filter((r) => r.index !== drop); return statementGaps(rows, s.balances); };
assert.deepEqual(without(upi, 3), [{ index: 4, date: "2026-11-05", missing: 22000 }]);
assert.deepEqual(without(spei, 2), [{ index: 3, date: "2026-12-01", missing: 4200 }]);
const flipped = upi.rows.map((_, n) => ({ ...upi.rows[upi.rows.length - 1 - n], index: n })), flippedBalances = [...upi.balances].reverse();
assert.deepEqual(statementGaps(flipped, flippedBalances), [], "newest first");
assert.deepEqual(statementGaps(flipped.filter((r) => r.index !== 2), flippedBalances).map((g) => g.missing), [22000]);
const owed = [{ a: 10, b: "110.00" }, { a: 20, b: "130.00" }, { a: 30, b: "160.00" }].map((x, index) => ({ index, date: "2026-11-0" + (index + 1), amount: x.a, type: "EXPENSE" as const, problem: null, b: x.b }));
assert.deepEqual(statementGaps(owed, owed.map((row) => row.b)), [], "a card's balance rises with spending");
assert.deepEqual(statementGaps(upi.rows, upi.balances.map(() => "")), [], "no balances printed");
assert.deepEqual(statementGaps(upi.rows, ["9.00", "3.00", "7.00", "1.00", "8.00", "2.00"]), [], "a column that isn't a running balance claims nothing");

console.log("statement csv: all checks pass");
