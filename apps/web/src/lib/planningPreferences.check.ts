import assert from "node:assert/strict";
import { isSalaryPlan, readSalaryPlans, versionOf, withSalaryPlan, withoutSalaryPlan } from "./planningPreferences";

const plan = { id: "salary", name: "Main salary", payday: 15, allocations: { bills: 50, savings: 20, discretionary: 30 }, active: true };
const legacy = { display: { numberFormat: "INR" }, financePlanning: { salaryPlans: [plan, { id: "bad", payday: 0 }] } };
assert.equal(readSalaryPlans(legacy).salaryPlans.length, 1);
assert.deepEqual(readSalaryPlans(null).salaryPlans, []);
assert.equal(isSalaryPlan({ ...plan, payday: 29 }), false);
assert.equal(isSalaryPlan({ ...plan, allocations: { bills: 50, savings: 20, discretionary: 29 } }), false);
assert.deepEqual(withSalaryPlan(legacy, { ...plan, name: "Updated" }).display, legacy.display);
assert.equal(readSalaryPlans(withSalaryPlan(legacy, { ...plan, name: "Updated" })).salaryPlans[0].name, "Updated");
assert.deepEqual(readSalaryPlans(withoutSalaryPlan(legacy, "salary")).salaryPlans, []);
// A plan's schedule (paySchedule.ts) is optional, and a wrong one refuses the plan.
assert.ok(isSalaryPlan({ ...plan, schedule: { cadence: "weekly", anchor: "2026-12-04", days: [] } }));
assert.equal(isSalaryPlan({ ...plan, schedule: { cadence: "weekly", anchor: null, days: [] } }), false);
const weekly = { ...plan, schedule: { cadence: "weekly" as const, anchor: "2026-12-04", days: [] } };
const older = (saved: typeof plan) => readSalaryPlans(withSalaryPlan(withSalaryPlan({}, weekly), saved)).salaryPlans[0];
assert.deepEqual(older({ ...plan, name: "Renamed" }).schedule, weekly.schedule, "an older app's save keeps the schedule");
assert.equal(older({ ...plan, payday: 20 }).schedule, undefined, "a day changed there is a monthly payday");
// Each save moves the plan's version on, whoever made it; the phone's and an older app's too.
const first = withSalaryPlan({}, plan), second = withSalaryPlan(first, { ...plan, name: "Again" });
assert.deepEqual([versionOf({}, plan.id), versionOf(first, plan.id), versionOf(second, plan.id), versionOf(second, "other")], [0, 1, 2, 0]);
assert.equal(versionOf(withSalaryPlan(second, { ...plan, version: 99 }), plan.id), 3, "the client's own number is never taken");
assert.equal(isSalaryPlan({ ...plan, version: 0 }), false);
const again = withSalaryPlan(withoutSalaryPlan(second, plan.id), plan);
assert.equal(versionOf(again, plan.id), 3, "made again after a delete: no version is used twice");
const older8 = { financePlanning: { salaryPlans: [{ ...plan, version: 4 }] } }; // saved before the count was kept apart
assert.equal(versionOf(withSalaryPlan(withoutSalaryPlan(older8, plan.id), plan), plan.id), 5);
console.log("planning preferences: all checks pass");
