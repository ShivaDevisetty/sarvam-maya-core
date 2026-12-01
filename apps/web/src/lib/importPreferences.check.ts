// npm run check:importprefs: merchant rules and statement templates (importPreferences.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { matchCategoryRule, setAccountRules } from "./categoryRules";
import { isRule, isTemplate, MAX_RULES, MAX_TEMPLATES, readImport, ruleKey, signature, templateFor, withImport, withoutImport, type ImportTemplate } from "./importPreferences";

assert.equal(ruleKey("UPI/ZOMATO/88213"), ruleKey("Zomato"));
assert.equal(ruleKey("12345 / 678"), "", "no words, no rule");
for (const line of ["UPI-SWIGGY-SWIGGY@SAMPLE-0000000001-FOOD", "UPI/SWIGGY/88213", "UPI/DR/SWIGGY/1", "swiggy", "SWIGGY *4471"]) assert.equal(ruleKey(line), "swiggy", line);
for (const [line, key] of [
  ["IMPS-0000000004-SAMPLE LANDLORD-RENT", "sample landlord"], ["NEFT-SBIN0001234-ACME PAYROLL", "acme payroll"], ["BIL/ONL/00012/NETFLIX", "netflix"],
  ["ACH/D/00123/LIFE COVER", "life cover"], ["UPI-REFUND-SWIGGY", "swiggy"], ["IMPS/P2A/000123/SAMPLE STORE", "sample store"],
  // Might be a name or a reference: no rule, and never the bank that comes after it.
  ...["UPI/CULT360/123456/HDFC BANK", "UPI/STUDIO 360 FITNESS/1/HDFC BANK", "UPI/1MG/123456/HDFC BANK", "UPI/O2/123/HDFC BANK", "UPI/EXXON1/HDFC BANK", "UPI/PAYTM123456/HDFC BANK", "UPI/TXN ID 412345/SWIGGY", "UPI/ref no 412345678901/SWIGGY", "UPI/TXN REF/SWIGGY", "UPI/UPI REF/SWIGGY", "UPI/REFERENCE NO/SWIGGY", "UPI/payment@okaxis/123456/HDFC BANK", "UPI/PAYMENT REF/ZOMATO", "UPI/PAYMENT FROM PHONE/SWIGGY", "UPI/self@ybl/1", "UPI/TRANSACTION ID/ZOMATO", "UPI/9876543210@ybl/HDFC BANK", "UPI-7-11-HDFC BANK", "NEFT-CITIN12345678-ACME PAYROLL", "UPI/T2411/SWIGGY/HDFC", "IMPS-P2A-XX1234-RAVI", "POS/416021******1234/SWIGGY", "POS/XXXXXX/SWIGGY", "POS/416021 XXXXXX 1234/SWIGGY", "UPI/RELIANCE FRESH 560001/HDFC BANK", "UPI/12345/67890", "UPI/H&M/123456/HDFC BANK"].map((line) => [line, ""]),
]) assert.equal(ruleKey(line), key, line);
assert.notEqual(ruleKey("NEFT-SBIN0001234-ACME PAYROLL"), ruleKey("NEFT-SBIN0001234-OTHER SHOP"));
const template: ImportTemplate = { headers: ["Date", "Narration", "Withdrawal Amt.", "Deposit Amt."], map: { date: "Date", description: "Narration", amount: "Withdrawal Amt.", credit: "Deposit Amt.", category: "" }, dateOrder: "DMY", moneyOut: "negative", accountId: "a1" };
assert.ok(isTemplate(template));
for (const bad of [null, [], {}, { ...template, headers: [] }, { ...template, map: { ...template.map, date: "Fecha" } }, { ...template, map: { ...template.map, description: "" } }, { ...template, dateOrder: "YMD" }, { ...template, accountId: "" }, { ...template, headers: ["x".repeat(121)] }]) assert.equal(isTemplate(bad), false, JSON.stringify(bad));
assert.ok(isRule({ merchant: "zomato", categoryId: "c1" }));
for (const bad of [null, {}, { merchant: "", categoryId: "c1" }, { merchant: "ZOMATO 12", categoryId: "c1" }, { merchant: "zomato", categoryId: "" }, { merchant: "zomato", categoryId: 4 }]) assert.equal(isRule(bad), false, JSON.stringify(bad));

// Saving keeps the rest of the preferences, replaces the same merchant or header row, and stays inside the limits.
const other = { financePlanning: { salaryPlans: [] }, display: { contrast: true } };
let prefs = withImport(other, { rules: [{ merchant: "zomato", categoryId: "food" }], template });
assert.deepEqual([prefs.financePlanning, prefs.display], [other.financePlanning, other.display]);
prefs = withImport(prefs, { rules: [{ merchant: "zomato", categoryId: "dining" }, { merchant: "shell", categoryId: "fuel" }] });
assert.deepEqual(readImport(prefs).rules, [{ merchant: "zomato", categoryId: "dining" }, { merchant: "shell", categoryId: "fuel" }]);
prefs = withImport(prefs, { template: { ...template, headers: template.headers.map((h) => h.toUpperCase()), map: { date: "DATE", description: "NARRATION", amount: "WITHDRAWAL AMT.", credit: "", category: "" }, accountId: "a2" } });
assert.equal(readImport(prefs).templates.length, 1);
assert.equal(templateFor(readImport(prefs).templates, template.headers)?.accountId, "a2");
assert.equal(templateFor(readImport(prefs).templates, ["Date", "Amount"]), null);
const word = (n: number) => `shop ${String.fromCharCode(97 + Math.floor(n / 676), 97 + (Math.floor(n / 26) % 26), 97 + (n % 26))}`;
const many = withImport({}, { rules: Array.from({ length: MAX_RULES + 20 }, (_, n) => ({ merchant: word(n), categoryId: "c" })) });
assert.equal(readImport(many).rules.length, MAX_RULES);
let full: unknown = {};
for (let n = 0; n < MAX_TEMPLATES + 5; n++) full = withImport(full, { template: { ...template, headers: [...template.headers, `c${n}`] } });
assert.equal(readImport(full).templates.length, MAX_TEMPLATES);
assert.ok(templateFor(readImport(full).templates, [...template.headers, `c${MAX_TEMPLATES + 4}`]), "the newest is kept");
prefs = withoutImport(prefs, { merchant: "zomato" });
assert.deepEqual(readImport(prefs).rules.map((r) => r.merchant), ["shell"]);
assert.equal(readImport(withoutImport(prefs, { template: signature(template.headers) })).templates.length, 0);
assert.deepEqual(readImport({ cashflowImport: { rules: "x", templates: [1] } }), { rules: [], templates: [] });

// The account's rule comes before the built-in ones, and only with a category of the kind being offered.
const categories = [{ id: "food", name: "Food" }, { id: "gifts", name: "Gifts" }];
assert.equal(matchCategoryRule("ZOMATO ORDER", categories)?.categoryId, "food");
setAccountRules([{ merchant: ruleKey("Zomato Order"), categoryId: "gifts" }]);
assert.equal(matchCategoryRule("UPI/ZOMATO ORDER/1", categories)?.categoryId, "gifts");
assert.equal(matchCategoryRule("ZOMATO ORDER", [categories[0]])?.categoryId, "food", "a rule whose category isn't offered is passed over");
setAccountRules([]);
// No save rewrites the whole preferences column from a copy read before: it would undo another save made meanwhile.
// Each key is set in one statement, or the row is locked first.
const stores = ["lib/preferences.ts", "app/api/finance/planning/route.ts", "app/api/finance/import-settings/route.ts"].map((path) => readFileSync(join(__dirname, "..", path), "utf8"));
assert.doesNotMatch(stores[0], /user\.update\(/, "lib/preferences.ts sets one key at a time");
for (const code of stores.slice(1)) assert.equal((code.match(/"id" = \$\{id\} FOR UPDATE/g) ?? []).length, (code.match(/user\.update\(/g) ?? []).length, "each save locks the row first");

console.log("import preferences: all checks pass");
