// npm run check:identity — severity, state and remediation rules for Identity & Legal.
import assert from "node:assert/strict";
import { defaultState, findingFor, remediation, severityRank, stateOf } from "./identityFindings";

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

console.log("identity checks passed");
