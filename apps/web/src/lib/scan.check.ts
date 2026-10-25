// Checks the OCR text parsers. Run: npm run check:scan
import assert from "node:assert/strict";
import { findDates, parseIdDocument, parseReceipt } from "./scan";

// Dates: formats, day/month order, impossible dates
assert.deepEqual(findDates("Issued 2021-02-04, expires 14/03/2031 and 31/02/2030", true).map((d) => d.date), ["2021-02-04", "2031-03-14"]);
assert.deepEqual(findDates("EXP 03/04/2030", false).map((d) => d.date), ["2030-03-04"]);
assert.deepEqual(findDates("EXP 03/04/2030", true).map((d) => d.date), ["2030-04-03"]);
assert.deepEqual(findDates("Date of Expiry 21 MAR 2032 / Mar 5, 2026", true).map((d) => d.date), ["2032-03-21", "2026-03-05"]);

// Passport: the MRZ wins
const passport = `REPUBLIC OF INDIA
PASSPORT
Date of Birth 12/05/1990
P<INDDEVISETTY<<SHIVA<<<<<<<<<<<<<<<<<<<<<<<
Z1234567<4IND9005129M3208187<<<<<<<<<<<<<<<6`;
assert.deepEqual(parseIdDocument(passport, true), { type: "Passport", number: "Z1234567", issueDate: null, expiryDate: "2032-08-18", fromMrz: true });

// US driver's license: labelled dates, birth date ignored
const license = `TEXAS DRIVER LICENSE
DL 12345678
DOB 07/04/1992
ISS 03/15/2022
EXP 07/04/2030`;
assert.deepEqual(parseIdDocument(license, false), { type: "Driver's License", number: "12345678", issueDate: "2022-03-15", expiryDate: "2030-07-04", fromMrz: false });

// PAN card
assert.equal(parseIdDocument("INCOME TAX DEPARTMENT\nPermanent Account Number\nABCDE1234F", true).number, "ABCDE1234F");

// Receipts: total beats subtotal, currency, merchant, date
const us = `Welcome to Trader Joe's
123 Main St
09/28/2026 14:02
BANANAS 1.99
SUBTOTAL $23.40
TAX $1.87
TOTAL $25.27
VISA ****1234`;
assert.deepEqual(parseReceipt(us, false), { merchant: "Trader Joe's", amount: 25.27, currency: "USD", date: "2026-09-28" });

const india = `TAX INVOICE
Paradise Biryani
Date: 28-09-2026
Chicken Biryani 1 x 420.00
Sub Total 840.00
CGST 2.5% 21.00
Grand Total Rs. 1,092.00`;
assert.deepEqual(parseReceipt(india, true), { merchant: "Paradise Biryani", amount: 1092, currency: "INR", date: "2026-09-28" });

console.log("scan checks passed");
