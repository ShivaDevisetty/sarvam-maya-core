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
// A plan's schedule (paySchedule.ts) is optional, and a wrong one refuses the plan.
assert.ok(isSalaryPlan({ ...plan, schedule: { cadence: "weekly", anchor: "2026-12-04", days: [] } }));
assert.equal(isSalaryPlan({ ...plan, schedule: { cadence: "weekly", anchor: null, days: [] } }), false);
const weekly = { ...plan, schedule: { cadence: "weekly" as const, anchor: "2026-12-04", days: [] } };
const older = (saved: typeof plan) => readSalaryPlans(withSalaryPlan(withSalaryPlan({}, weekly), saved)).salaryPlans[0];
assert.deepEqual(older({ ...plan, name: "Renamed" }).schedule, weekly.schedule, "an older app's save keeps the schedule");
assert.equal(older({ ...plan, payday: 20 }).schedule, undefined, "a day changed there is a monthly payday");
const at = (rev: number, name: string) => ({ ...weekly, rev, name });
const inOrder = (...plans: ReturnType<typeof at>[]) => readSalaryPlans(plans.reduce<unknown>((saved, plan) => withSalaryPlan(saved, plan), {})).salaryPlans[0].name;
assert.equal(inOrder(at(1, "first"), at(2, "second")), "second");
assert.equal(inOrder(at(2, "second"), at(1, "first")), "second", "a slow save arriving late");
assert.equal(isSalaryPlan({ ...plan, rev: "1" }), false);
console.log("planning preferences: all checks pass");
