"use client";

import { Card } from "@/components/ui/Card";

export type DietMeal = { id: string; time: string; title: string; kcal: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null; items: string[]; supplements: string[]; notes: string | null; skipOnRestDays: boolean };
export type DietPlan = { name: string; kcal: number; proteinG: number; carbsG: number; fatG: number; fiber: string | null; water: string | null; restDayNote: string | null; meals: DietMeal[] };

// The saved diet plan, read-only (seeded; edited in the database for now).
export function DietPlanView({ plan }: { plan: DietPlan | null }) {
  return (
    <Card tint="peach" padding="compact">
      <div className="border-b border-surface-muted px-4 py-3 text-sm font-semibold text-gray-500">{plan?.name ?? "Diet plan"}</div>
      {!plan ? <div className="p-4 text-sm text-gray-500">No diet plan saved yet.</div> : (
        <div className="flex flex-col gap-4 p-4">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
            {[["Calories", `~${plan.kcal.toLocaleString("en-US")} kcal`], ["Protein", `${plan.proteinG} g`], ["Carbs", `${plan.carbsG} g`], ["Fat", `${plan.fatG} g`], ["Fiber", plan.fiber], ["Water", plan.water]].map(([label, value]) => (
              <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold">{value ?? "--"}</dd></div>
            ))}
          </dl>
          <ol className="flex flex-col gap-3">
            {plan.meals.map((meal) => (
              <li key={meal.id} className="rounded-card border border-surface-muted p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p><span className="font-semibold">{meal.time}</span> · {meal.title}{meal.kcal != null && <span className="text-gray-500"> · ~{meal.kcal} kcal</span>}</p>
                  {meal.skipOnRestDays && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Skip on rest days</span>}
                </div>
                {meal.items.length > 0 && <ul className="mt-1 list-disc pl-5">{meal.items.map((item) => <li key={item}>{item}</li>)}</ul>}
                {meal.supplements.length > 0 && <p className="mt-1 text-accent"><span className="font-medium">Supplements:</span> {meal.supplements.join(" · ")}</p>}
                {meal.proteinG != null && <p className="mt-1 text-gray-500">Macros: {meal.proteinG} g protein, {meal.carbsG} g carbs, {meal.fatG} g fat</p>}
                {meal.notes && <p className="mt-1 text-gray-500">{meal.notes}</p>}
              </li>
            ))}
          </ol>
          {plan.restDayNote && <p className="text-sm text-gray-500">{plan.restDayNote}</p>}
        </div>
      )}
    </Card>
  );
}
