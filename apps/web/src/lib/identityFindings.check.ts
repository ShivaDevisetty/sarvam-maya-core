// npm run check:identity — severity, state and remediation rules for Identity & Legal.
import assert from "node:assert/strict";
import { categoryOf, defaultState, findingFor, needsAttention, remediation, RENEWING, severityRank, stateOf, travelReadyUntil, WALLET_RANK, walletStatus, walletTip } from "./identityFindings";

const today = "2026-10-02";
const doc = (expiryDate: string, expiryKind: "date" | "never" | "na" = "date", issueDate = "2022-01-01", identityType = "Driving licence") => ({ identityType, issueDate, expiryDate, expiryKind });

assert.equal(findingFor(doc("2026-09-11"), today).severity, "High", "expired");
assert.equal(findingFor(doc("2026-09-11"), today).finding, "Expired 21 days ago");
assert.equal(findingFor(doc("2026-11-30"), today).severity, "Medium", "59 days left");
assert.equal(findingFor(doc("2026-11-30"), today).finding, "Expires in 59 days");
assert.equal(findingFor(doc("2026-12-31"), today).severity, "Medium", "exactly 90 days is still Medium");
assert.equal(findingFor(doc("2027-01-01"), today).severity, "Passed", "91 days is Passed");
assert.equal(findingFor(doc("2026-10-02"), today).finding, "Expires today");
assert.equal(findingFor(doc(""), today).severity, "Low", "dated document without an expiry");
assert.equal(findingFor(doc("", "never"), today).severity, "Info");
assert.equal(findingFor(doc("", "na"), today).severity, "Info");
assert.equal(findingFor(doc("2032-08-20", "date", "2022-08-23"), today).finding, "Valid for 5 years 10 months");
const used = findingFor(doc("2026-11-30", "date", "2022-12-01"), today).used!;
assert.ok(used > 0.95 && used < 0.97, "validity used ~96%");

assert.equal(defaultState("Passed"), "OK");
assert.equal(defaultState("Info"), "Not applicable");
assert.equal(defaultState("High"), "To verify");
assert.equal(stateOf("Renewal in progress", "Medium"), "Renewal in progress", "a saved state wins");
assert.equal(stateOf("nonsense", "Medium"), "To verify", "unknown saved state falls back");
assert.ok(severityRank("High") < severityRank("Medium") && severityRank("Info") < severityRank("Passed"), "most urgent first");

assert.match(remediation({ identityType: "Passport" }, findingFor(doc("2026-11-30"), today)), /6 months/);
assert.match(remediation({ identityType: "Driver's License" }, findingFor(doc("2026-09-01"), today)), /^It has expired\. Renew at your licensing office/);
assert.match(remediation({ identityType: "Aadhar" }, findingFor(doc(""), today)), /Add the expiry date/);

// The wallet: plain words, the passport travel-ready date and the category.
const pass = (expiryDate: string, extra: Partial<{ reviewState: string | null; expiryKind: "date" | "never" | "na" }> = {}) => ({ identityType: "Passport", issueDate: "2017-03-12", expiryDate, expiryKind: "date" as const, ...extra });
assert.equal(travelReadyUntil(pass("2027-03-11")), "2026-09-11", "six months before expiry");
assert.equal(travelReadyUntil(pass("2027-08-31")), "2027-02-28", "the 31st falls on the month's last day");
assert.equal(travelReadyUntil(pass("2027-01-15")), "2026-07-15", "across the year end");
assert.equal(travelReadyUntil({ identityType: "Driving licence", expiryDate: "2030-01-01", expiryKind: "date" }), null, "passports only");
assert.equal(travelReadyUntil(pass("", { expiryKind: "never" })), null);
assert.equal(walletStatus(pass("2026-09-11"), today), "expired");
assert.equal(walletStatus(pass("2026-09-11", { reviewState: RENEWING }), today), "renewing", "Mark renewing wins over expired");
assert.equal(walletStatus(pass("2026-11-30"), today), "soon");
assert.equal(walletStatus(pass("2026-11-30", { reviewState: "OK" }), today), "soon", "old saved states other than renewing are ignored");
assert.equal(walletStatus(pass("2027-03-11"), today), "travel", "valid for 5 months: not travel-ready since 11 Sept 2026");
assert.equal(walletStatus(pass("2027-05-01"), today), "valid", "travel-ready until 1 Nov 2026");
assert.equal(walletStatus({ ...doc("2030-01-01"), reviewState: RENEWING }, today), "valid", "renewing only shows while it's due");
assert.equal(walletStatus(doc(""), today), "nodate");
assert.equal(walletStatus(doc("", "never"), today), "never");
assert.ok(needsAttention("travel") && needsAttention("nodate") && !needsAttention("never") && !needsAttention("valid"));
assert.equal(categoryOf("US visa (B1/B2)"), "Travel");
assert.equal(categoryOf("Car insurance"), "Driving & vehicle", "a car's insurance is about the car");
assert.equal(categoryOf("Health insurance card"), "Health");
assert.equal(categoryOf("Driver's License"), "Driving & vehicle");
assert.equal(categoryOf("PAN Card"), "Tax & identity");
assert.equal(categoryOf("Gym membership"), "Other");
assert.equal(walletStatus(pass("2027-03-11", { reviewState: RENEWING }), today), "renewing", "a passport due for travel can be marked renewing");
assert.ok(WALLET_RANK.travel < WALLET_RANK.never && WALLET_RANK.expired < WALLET_RANK.soon, "renew-for-travel sorts above documents that never expire");
assert.match(walletTip(pass("2027-03-11"), today), /Renew it before you travel/);
assert.doesNotMatch(walletTip(pass("2030-01-01"), today), /Medium/, "no severity names in the tips");

console.log("identity checks passed");
