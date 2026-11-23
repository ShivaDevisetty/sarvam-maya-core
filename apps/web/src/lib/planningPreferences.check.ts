import assert from "node:assert/strict";
import { isSalaryPlan, readSalaryPlans, withSalaryPlan, withoutSalaryPlan } from "./planningPreferences";

const plan = { id: "salary", name: "Main salary", payday: 15, allocations: { bills: 50, savings: 20, discretionary: 30 }, active: true };
const legacy = { display: { numberFormat: "INR" }, financePlanning: { salaryPlans: [plan, { id: "bad", payday: 0 }] } };
assert.equal(readSalaryPlans(legacy).salaryPlans.length, 1);
assert.deepEqual(readSalaryPlans(null).salaryPlans, []);
assert.equal(isSalaryPlan({ ...plan, payday: 29 }), false);
assert.equal(isSalaryPlan({ ...plan, allocations: { bills: 50, savings: 20, discretionary: 29 } }), false);
assert.deepEqual(withSalaryPlan(legacy, { ...plan, name: "Updated" }).display, legacy.display);
assert.equal(readSalaryPlans(withSalaryPlan(legacy, { ...plan, name: "Updated" })).salaryPlans[0].name, "Updated");
assert.deepEqual(readSalaryPlans(withoutSalaryPlan(legacy, "salary")).salaryPlans, []);
console.log("planning preferences: all checks pass");
