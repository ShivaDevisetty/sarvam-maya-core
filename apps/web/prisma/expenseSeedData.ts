import type { PrismaClient } from "@prisma/client";

// Mirrors the icon/color auto-assignment in src/lib/expenseIcons.tsx (kept separate so this plain seed
// script never has to import a .tsx file with React components).
const PALETTE = ["#5b6b7f", "#00b37e", "#ff6b2c", "#ff3d8b", "#2b8fff", "#ffa416", "#54c23a", "#c2185b", "#00c2d7", "#ff3b5c", "#18c9a8", "#b0763a"]; // same order as lib/expenseIcons.tsx
const AUTO_ICON_RULES: [RegExp, string][] = [
  [/grocer|market|kirana/i, "cart"], [/restaur|dining|dinner|food|eat/i, "utensils"], [/coffee|cafe|tea/i, "coffee"],
  [/rent|hous|mortgage/i, "home"], [/util|electric|power/i, "zap"], [/repair|maint/i, "wrench"],
  [/auto|car|vehicle/i, "car"], [/fuel|petrol|diesel/i, "fuel"], [/transit|bus|metro|train|parking|toll/i, "bus"],
  [/shop/i, "shopping-bag"], [/cloth|apparel/i, "shirt"], [/electronic|gadget|tech/i, "cpu"],
  [/health|doctor|medical/i, "heart"], [/pharm|medicine/i, "pill"], [/fitness|gym|sport/i, "dumbbell"],
  [/travel|flight|trip/i, "plane"], [/entertain|movie|game/i, "film"], [/subscri|stream|member/i, "repeat"],
  [/gift|donat|charit/i, "gift"], [/bank|saving|checking|hdfc|icici|sbi|axis|kotak|chase|wells|citi|boa/i, "landmark"],
  [/credit|amex|visa|master|card/i, "credit-card"], [/cash|wallet/i, "banknote"], [/invest|stock|mutual|fund/i, "trending-up"],
  [/salary|paycheck|payroll/i, "briefcase"], [/phone|mobile|internet|broadband/i, "smartphone"],
  [/pet|dog|cat|vet/i, "paw-print"], [/educat|school|college|tuition/i, "graduation-cap"], [/child|baby|kid/i, "baby"],
  [/business|freelance|client/i, "star"], [/interest|deposit/i, "piggy-bank"],
];
function autoIcon(name: string) { for (const [re, key] of AUTO_ICON_RULES) if (re.test(name)) return key; return "more-horizontal"; }
function autoColor(name: string) { let hash = 0; for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0; return PALETTE[hash % PALETTE.length]; }
function styled(name: string) { return { icon: autoIcon(name), color: autoColor(name) }; }

const ACCOUNTS = [
  { name: "Chase Checking", kind: "DEBIT", currency: "USD", openingBalance: 1650 },
  { name: "Amex Gold", kind: "CREDIT", currency: "USD", openingBalance: 0 },
  { name: "Cash (USD)", kind: "CASH", currency: "USD", openingBalance: 85 },
  { name: "HDFC Savings", kind: "DEBIT", currency: "INR", openingBalance: 65000 },
  { name: "ICICI Credit", kind: "CREDIT", currency: "INR", openingBalance: 0 },
  { name: "Cash (INR)", kind: "CASH", currency: "INR", openingBalance: 3500 },
] as const;

const CATEGORY_GROUPS: Record<string, string[]> = {
  "Food & dining": ["Groceries", "Restaurants", "Coffee"],
  Housing: ["Rent", "Utilities", "Home improvement"],
  "Auto & transport": ["Fuel", "Public transit", "Auto maintenance", "Parking & tolls"],
  Shopping: ["Electronics", "Clothing", "General shopping"],
  Health: ["Pharmacy", "Doctor", "Fitness"],
  "Travel & lifestyle": ["Travel", "Entertainment", "Subscriptions"],
  Other: ["Gifts", "Charity", "Misc"],
};
const INCOME_CATEGORIES = ["Paycheck", "Business income", "Interest", "Other income"];

// month offset from the current month: 0 = this month, -1 = last month, -2 = two months back
function dateIn(offset: number, day: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, day));
}

export async function seedExpenses(prisma: PrismaClient, userId: string) {
  const accountByName = new Map<string, string>();
  for (const account of ACCOUNTS) {
    const { icon, color } = styled(account.name);
    const row = await prisma.expenseAccount.upsert({
      where: { userId_name: { userId, name: account.name } },
      update: {},
      create: { userId, name: account.name, kind: account.kind as any, currency: account.currency as any, openingBalance: account.openingBalance, icon, color },
    });
    accountByName.set(account.name, row.id);
  }

  const categoryByName = new Map<string, string>();
  for (const [group, names] of Object.entries(CATEGORY_GROUPS)) {
    for (const name of names) {
      const { icon, color } = styled(name);
      const row = await prisma.expenseCategory.upsert({ where: { userId_name: { userId, name } }, update: {}, create: { userId, name, group, isIncome: false, icon, color } });
      categoryByName.set(name, row.id);
    }
  }
  for (const name of INCOME_CATEGORIES) {
    const { icon, color } = styled(name);
    const row = await prisma.expenseCategory.upsert({ where: { userId_name: { userId, name } }, update: {}, create: { userId, name, group: "Income", isIncome: true, icon, color } });
    categoryByName.set(name, row.id);
  }

  // Idempotent guard: transactions have no natural unique key, so only seed them once per user.
  if (await prisma.expenseTransaction.count({ where: { userId } }) > 0) return;

  const acc = (name: string) => accountByName.get(name)!;
  const cat = (name: string) => categoryByName.get(name)!;
  const sample = [
    { type: "EXPENSE", description: "Charger cable", merchant: "Best Buy", category: "Electronics", currency: "USD", amount: 24.99, date: dateIn(0, 27), account: "Amex Gold" },
    { type: "EXPENSE", description: "Weekly shop", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 84.5, date: dateIn(0, 27), account: "Chase Checking" },
    { type: "EXPENSE", description: "Spotify", merchant: "Spotify", category: "Subscriptions", currency: "USD", amount: 10.99, date: dateIn(0, 26), account: "Amex Gold", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 650, date: dateIn(0, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 2200, date: dateIn(0, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Dinner out", merchant: "Mezze", category: "Restaurants", currency: "USD", amount: 48.5, date: dateIn(0, 20), account: "Amex Gold", tags: ["date-night"] },
    { type: "EXPENSE", description: "Coffee", merchant: "Starbucks", category: "Coffee", currency: "USD", amount: 5.25, date: dateIn(0, 24), account: "Cash (USD)" },
    { type: "EXPENSE", description: "Gym", merchant: "Planet Fitness", category: "Fitness", currency: "USD", amount: 24.99, date: dateIn(0, 5), account: "Amex Gold", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 650, date: dateIn(-1, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Weekly shop", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 92.4, date: dateIn(-1, 14), account: "Chase Checking" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 2200, date: dateIn(-1, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Flights", merchant: "United", category: "Travel", currency: "USD", amount: 260, date: dateIn(-1, 9), account: "Amex Gold", tags: ["goa-trip"] },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 650, date: dateIn(-2, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 2200, date: dateIn(-2, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Groceries", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 98.5, date: dateIn(-2, 11), account: "Chase Checking" },

    { type: "EXPENSE", description: "Petrol", merchant: "Shell", category: "Fuel", currency: "INR", amount: 1800, date: dateIn(0, 25), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "Reliance Fresh", category: "Groceries", currency: "INR", amount: 3200, date: dateIn(0, 12), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Family dinner", merchant: "Paradise", category: "Restaurants", currency: "INR", amount: 2400, date: dateIn(0, 8), account: "ICICI Credit" },
    { type: "EXPENSE", description: "Electricity", merchant: "TSSPDCL", category: "Utilities", currency: "INR", amount: 1650, date: dateIn(0, 6), account: "HDFC Savings", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Freelance", merchant: "Client", category: "Business income", currency: "INR", amount: 18000, date: dateIn(0, 10), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "More", category: "Groceries", currency: "INR", amount: 2800, date: dateIn(-1, 11), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Petrol", merchant: "IOC", category: "Fuel", currency: "INR", amount: 1950, date: dateIn(-1, 19), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "Reliance", category: "Groceries", currency: "INR", amount: 3400, date: dateIn(-2, 9), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Diwali gifts", merchant: "Local", category: "Gifts", currency: "INR", amount: 4500, date: dateIn(-2, 22), account: "Cash (INR)" },

    { type: "TRANSFER", description: "Card payment", category: null, currency: "USD", amount: 150, date: dateIn(0, 18), account: "Chase Checking", toAccount: "Amex Gold" },
  ] as const;

  await prisma.expenseTransaction.createMany({
    data: sample.map((row) => ({
      userId, type: row.type as any, description: row.description, merchant: "merchant" in row ? row.merchant : null,
      categoryId: row.category ? cat(row.category) : null, currency: row.currency as any, amount: row.amount, date: row.date,
      accountId: acc(row.account), toAccountId: "toAccount" in row && row.toAccount ? acc(row.toAccount) : null,
      tags: "tags" in row ? [...row.tags] : [], isRecurring: "isRecurring" in row ? row.isRecurring : false,
      frequency: "frequency" in row ? (row.frequency as any) : null,
    })),
  });

  // Sample budgets, one per currency's biggest recurring categories.
  const budgets: [string, "USD" | "INR", number][] = [
    ["Rent", "USD", 1200], ["Groceries", "USD", 450], ["Restaurants", "USD", 250], ["Fuel", "USD", 160],
    ["Subscriptions", "USD", 60], ["Groceries", "INR", 8000], ["Fuel", "INR", 4000], ["Utilities", "INR", 3000],
  ];
  for (const [name, currency, amount] of budgets) {
    // Monthly, over one category each (ADR 0019); kept if the seed runs again.
    if (await prisma.expenseBudget.findFirst({ where: { userId, name, currency }, select: { id: true } })) continue;
    await prisma.expenseBudget.create({ data: { userId, name, currency, amount, categories: { connect: [{ id: cat(name) }] } } });
  }
}
