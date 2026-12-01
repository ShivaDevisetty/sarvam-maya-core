import { isPaySchedule, type PaySchedule } from "./paySchedule";

// `payday` is the day of the month (1 to 28) every plan has had since the start; `schedule` (paySchedule.ts) says more.
export type SalaryPlan = { id: string; name: string; payday: number; schedule?: PaySchedule; rev?: number; allocations: { bills: number; savings: number; discretionary: number }; active: boolean };
export type PreferenceObject = Record<string, unknown>;

const object = (value: unknown): PreferenceObject => value && typeof value === "object" && !Array.isArray(value) ? value as PreferenceObject : {};

export function isSalaryPlan(value: unknown): value is SalaryPlan {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const plan = value as Partial<SalaryPlan>, allocations = plan.allocations, payday = plan.payday;
  return typeof plan.id === "string" && typeof plan.name === "string" && typeof payday === "number" && Number.isInteger(payday) && payday >= 1 && payday <= 28 && !!allocations && typeof allocations === "object" && [allocations.bills, allocations.savings, allocations.discretionary].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) && allocations.bills + allocations.savings + allocations.discretionary === 100 && typeof plan.active === "boolean" && (plan.schedule === undefined || isPaySchedule(plan.schedule)) && (plan.rev === undefined || (Number.isSafeInteger(plan.rev) && plan.rev > 0));
}

export function readSalaryPlans(preferences: unknown): { preferences: PreferenceObject; salaryPlans: SalaryPlan[] } {
  const prefs = object(preferences), finance = object(prefs.financePlanning);
  return { preferences: prefs, salaryPlans: Array.isArray(finance.salaryPlans) ? finance.salaryPlans.filter(isSalaryPlan).slice(0, 10) : [] };
}

export function withSalaryPlan(preferences: unknown, plan: SalaryPlan): PreferenceObject {
  const { preferences: prefs, salaryPlans } = readSalaryPlans(preferences);
  // An app from before schedules sends only the day: the schedule it can't see stays, unless that day was changed there.
  const before = salaryPlans.find((item) => item.id === plan.id);
  // `rev` is when the change was made: one that arrives after a later one (a slow request) doesn't undo it.
  if (before?.rev && plan.rev && plan.rev < before.rev) return prefs;
  const kept = plan.schedule === undefined && before?.schedule && before.payday === plan.payday ? { ...plan, schedule: before.schedule } : plan;
  return { ...prefs, financePlanning: { ...object(prefs.financePlanning), salaryPlans: [...salaryPlans.filter((item) => item.id !== plan.id), kept] } };
}

export function withoutSalaryPlan(preferences: unknown, id: string): PreferenceObject {
  const { preferences: prefs, salaryPlans } = readSalaryPlans(preferences);
  return { ...prefs, financePlanning: { ...object(prefs.financePlanning), salaryPlans: salaryPlans.filter((item) => item.id !== id) } };
}
