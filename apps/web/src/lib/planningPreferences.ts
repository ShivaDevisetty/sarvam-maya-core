import { isPaySchedule, type PaySchedule } from "./paySchedule";

// `payday` is the day of the month (1 to 28) every plan has had since the start; `schedule` (paySchedule.ts) says more.
// `version` counts the plan's saves, set by the server: a save made from an older version is refused (PUT, `base`).
export type SalaryPlan = { id: string; name: string; payday: number; schedule?: PaySchedule; version?: number; allocations: { bills: number; savings: number; discretionary: number }; active: boolean };
export type PreferenceObject = Record<string, unknown>;
export const MAX_PLANS = 10;

const object = (value: unknown): PreferenceObject => value && typeof value === "object" && !Array.isArray(value) ? value as PreferenceObject : {};

export function isSalaryPlan(value: unknown): value is SalaryPlan {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const plan = value as Partial<SalaryPlan>, allocations = plan.allocations, payday = plan.payday;
  return typeof plan.id === "string" && typeof plan.name === "string" && typeof payday === "number" && Number.isInteger(payday) && payday >= 1 && payday <= 28 && !!allocations && typeof allocations === "object" && [allocations.bills, allocations.savings, allocations.discretionary].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) && allocations.bills + allocations.savings + allocations.discretionary === 100 && typeof plan.active === "boolean" && (plan.schedule === undefined || isPaySchedule(plan.schedule)) && (plan.version === undefined || (Number.isSafeInteger(plan.version) && plan.version > 0));
}

export function readSalaryPlans(preferences: unknown): { preferences: PreferenceObject; salaryPlans: SalaryPlan[] } {
  const prefs = object(preferences), finance = object(prefs.financePlanning);
  return { preferences: prefs, salaryPlans: Array.isArray(finance.salaryPlans) ? finance.salaryPlans.filter(isSalaryPlan).slice(0, MAX_PLANS) : [] };
}

export const versionOf = (preferences: unknown, id: string) => readSalaryPlans(preferences).salaryPlans.find((item) => item.id === id)?.version ?? 0;

export function withSalaryPlan(preferences: unknown, plan: SalaryPlan): PreferenceObject {
  const { preferences: prefs, salaryPlans } = readSalaryPlans(preferences);
  // An app from before schedules sends only the day: the schedule it can't see stays, unless that day was changed there.
  const before = salaryPlans.find((item) => item.id === plan.id);
  const kept = plan.schedule === undefined && before?.schedule && before.payday === plan.payday ? { ...plan, schedule: before.schedule } : plan;
  // A plan made again after a delete doesn't restart the count: an old page's save can't match the new one.
  const finance = object(prefs.financePlanning), used = Number.isSafeInteger(finance.versions) ? (finance.versions as number) : 0;
  const version = Math.max(before?.version ?? 0, used) + 1;
  const next = { ...kept, version };
  return { ...prefs, financePlanning: { ...finance, versions: version, salaryPlans: [...salaryPlans.filter((item) => item.id !== plan.id), next] } };
}

export function withoutSalaryPlan(preferences: unknown, id: string): PreferenceObject {
  const { preferences: prefs, salaryPlans } = readSalaryPlans(preferences);
  const finance = object(prefs.financePlanning), used = Number.isSafeInteger(finance.versions) ? (finance.versions as number) : 0;
  const versions = Math.max(used, ...salaryPlans.map((item) => item.version ?? 0));
  return { ...prefs, financePlanning: { ...finance, versions, salaryPlans: salaryPlans.filter((item) => item.id !== id) } };
}
