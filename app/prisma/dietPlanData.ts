import type { PrismaClient } from "@prisma/client";

// Starter diet plan. Seeded once per user (skipped if they already have a plan).
export const DEFAULT_DIET_PLAN = {
  name: "Daily diet plan",
  kcal: 2200,
  proteinG: 188,
  carbsG: 195,
  fatG: 58,
  fiber: "30-35 g",
  water: "3.5-4 L",
  restDayNote: "Rest days (Wed/Sun): keep Meals 1, 2 and 4 the same. Skip Meal 3, the pre-workout supplement and the post-workout shake.",
  meals: [
    { time: "6:30 AM", title: "Early morning drink", items: ["Ginger + Turmeric + ACV + Black Pepper in 250-300 ml water"] },
    { time: "7:00 AM", title: "Empty stomach", supplements: ["NOW Glutathione 500 mg"] },
    {
      time: "7:00 AM", title: "Meal 1 (Breakfast)", kcal: 430, proteinG: 35, carbsG: 48, fatG: 10,
      items: ["Dymatize Whey - 30 g", "Rolled Oats - 35 g raw (85 g cooked)", "Banana - 80 g", "Mixed Seeds - 8 g", "Whole Egg - 1 egg", "Psyllium Husk - 5 g (mixed into oats)", "Flaxseeds (ground) - 10 g", "Spearmint Tea - 1 cup"],
      supplements: ["Vitamin D3 5000 IU", "Vitamin E 1 cap", "Omega-3 2 softgels", "Spirulina 6 tablets"],
    },
    {
      time: "12:30 PM", title: "Meal 2 (Lunch)", kcal: 505, proteinG: 52, carbsG: 52, fatG: 8,
      items: ["Chicken Breast - 235 g raw (185 g cooked)", "Sweet Potato - 150 g raw (125 g cooked)", "Lemon - half, squeezed", "Broccoli 200 g raw (180 g cooked) + Carrot 70 g + Capsicum 150 g raw (127 g cooked)"],
      supplements: ["Saw Palmetto 320 mg 1 softgel"],
    },
    {
      time: "4:00-4:30 PM", title: "Meal 3 (Pre-workout)", kcal: 475, proteinG: 33, carbsG: 62, fatG: 10, skipOnRestDays: true,
      items: ["Rolled Oats - 55 g raw (130 g cooked)", "Banana - 80 g", "Whole Eggs - 2 eggs", "Dymatize Whey - half scoop (15 g)"],
    },
    {
      time: "5:30-6:00 PM", title: "Pre-workout supplement", skipOnRestDays: true,
      supplements: ["Transparent Labs BULK - half scoop (week 1-2), then 1 scoop, with 10-12 oz water, 20-30 min before training"],
    },
    {
      time: "Post-workout", title: "Post-workout shake", kcal: 190, proteinG: 27, carbsG: 5, fatG: 3, skipOnRestDays: true,
      notes: "Within 30 min of finishing.",
      items: ["Dymatize Whey - 30 g", "Chia Seeds - 5 g", "Sabja Seeds - 5 g", "Creatine Monohydrate - 5 g", "Water - 400-500 ml"],
    },
    {
      time: "8:30-9:00 PM", title: "Meal 4 (Dinner)", kcal: 510, proteinG: 38, carbsG: 18, fatG: 19,
      items: ["Tofu (firm) - 280 g raw (245 g cooked)", "Zucchini OR Bottle Gourd - 330 g raw (220 g cooked)", "Garlic - 2 cloves (or 1/4 tsp garlic powder)", "Olive Oil - 5 g", "Optional: 1 whole egg if protein is tight", "Spearmint Tea - 1 cup"],
      supplements: ["Omega-3 2 softgels", "KSM-66 Ashwagandha 1 cap"],
    },
    { time: "10:00-10:30 PM", title: "Before bed (empty stomach)", supplements: ["ZMA - 3 caps"] },
  ],
};

export async function seedDietPlan(prisma: PrismaClient, userId: string) {
  if (await prisma.dietPlan.findUnique({ where: { userId } })) return false;
  const { meals, ...plan } = DEFAULT_DIET_PLAN;
  await prisma.dietPlan.create({
    data: { userId, ...plan, meals: { create: meals.map((meal, sortOrder) => ({ sortOrder, ...meal })) } },
  });
  return true;
}
