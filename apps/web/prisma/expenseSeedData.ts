import type { PrismaClient } from "@prisma/client";

// Mirrors the icon/color auto-assignment in src/lib/expenseIcons.tsx
const PALETTE = ["#5b6b7f", "#00b37e", "#ff6b2c", "#ff3d8b", "#2b8fff", "#ffa416", "#54c23a", "#c2185b", "#00c2d7", "#ff3b5c", "#18c9a8", "#b0763a"];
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

function dateIn(offset: number, day: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, day));
}

export async function seedExpenses(prisma: PrismaClient, userId: string) {
  // Ensure Net Worth accounts exist for transactions
  const chase = await prisma.bankAccount.findFirst({ where: { userId, accountName: "Chase Checking" } }) ??
    await prisma.bankAccount.create({ data: { userId, accountName: "Chase Checking", currency: "USD", currentBalance: 4200, institution: "Chase" } });
  
  const amex = await prisma.creditCard.findFirst({ where: { userId, cardName: "Amex Gold" } }) ??
    await prisma.creditCard.create({ data: { userId, cardName: "Amex Gold", currency: "USD", currentBalance: 850, issuer: "American Express" } });

  const cashUsd = await prisma.cashHolding.findFirst({ where: { userId, name: "Cash (USD)" } }) ??
    await prisma.cashHolding.create({ data: { userId, name: "Cash (USD)", currency: "USD", amount: 400 } });

  const hdfc = await prisma.bankAccount.findFirst({ where: { userId, accountName: "HDFC Savings" } }) ??
    await prisma.bankAccount.create({ data: { userId, accountName: "HDFC Savings", currency: "INR", currentBalance: 180000, institution: "HDFC" } });

  const icici = await prisma.creditCard.findFirst({ where: { userId, cardName: "ICICI Credit" } }) ??
    await prisma.creditCard.create({ data: { userId, cardName: "ICICI Credit", currency: "INR", currentBalance: 12000, issuer: "ICICI" } });

  const cashInr = await prisma.cashHolding.findFirst({ where: { userId, name: "Cash (INR)" } }) ??
    await prisma.cashHolding.create({ data: { userId, name: "Cash (INR)", currency: "INR", amount: 9000 } });

  const accountMap = new Map<string, { ref: string; bankId?: string; cardId?: string; cashId?: string }>([
    ["Chase Checking", { ref: `accounts:${chase.id}`, bankId: chase.id }],
    ["Amex Gold", { ref: `cards:${amex.id}`, cardId: amex.id }],
    ["Cash (USD)", { ref: `cash:${cashUsd.id}`, cashId: cashUsd.id }],
    ["HDFC Savings", { ref: `accounts:${hdfc.id}`, bankId: hdfc.id }],
    ["ICICI Credit", { ref: `cards:${icici.id}`, cardId: icici.id }],
    ["Cash (INR)", { ref: `cash:${cashInr.id}`, cashId: cashInr.id }],
  ]);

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

  // Idempotent guard: transactions seeded once per user
  if (await prisma.expenseTransaction.count({ where: { userId } }) > 0) return;

  const cat = (name: string) => categoryByName.get(name)!;
  const sample = [
    { type: "EXPENSE", description: "Charger cable", merchant: "Best Buy", category: "Electronics", currency: "USD", amount: 50.96, date: dateIn(0, 27), account: "Amex Gold" },
    { type: "EXPENSE", description: "Weekly shop", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 112.4, date: dateIn(0, 27), account: "Chase Checking" },
    { type: "EXPENSE", description: "Spotify", merchant: "Spotify", category: "Subscriptions", currency: "USD", amount: 16, date: dateIn(0, 26), account: "Amex Gold", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 1200, date: dateIn(0, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 4200, date: dateIn(0, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Dinner out", merchant: "Mezze", category: "Restaurants", currency: "USD", amount: 88.3, date: dateIn(0, 20), account: "Amex Gold", tags: ["date-night"] },
    { type: "EXPENSE", description: "Coffee", merchant: "Starbucks", category: "Coffee", currency: "USD", amount: 6.75, date: dateIn(0, 24), account: "Cash (USD)" },
    { type: "EXPENSE", description: "Gym", merchant: "Planet Fitness", category: "Fitness", currency: "USD", amount: 24.99, date: dateIn(0, 5), account: "Amex Gold", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 1200, date: dateIn(-1, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Weekly shop", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 395.1, date: dateIn(-1, 14), account: "Chase Checking" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 4200, date: dateIn(-1, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Flights", merchant: "United", category: "Travel", currency: "USD", amount: 612, date: dateIn(-1, 9), account: "Amex Gold", tags: ["goa-trip"] },
    { type: "EXPENSE", description: "Rent", merchant: "Landlord", category: "Rent", currency: "USD", amount: 1200, date: dateIn(-2, 1), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Salary", merchant: "Employer", category: "Paycheck", currency: "USD", amount: 4200, date: dateIn(-2, 15), account: "Chase Checking", isRecurring: true, frequency: "MONTH" },
    { type: "EXPENSE", description: "Groceries", merchant: "Walmart", category: "Groceries", currency: "USD", amount: 418, date: dateIn(-2, 11), account: "Chase Checking" },

    { type: "EXPENSE", description: "Petrol", merchant: "Shell", category: "Fuel", currency: "INR", amount: 2400, date: dateIn(0, 25), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "Reliance Fresh", category: "Groceries", currency: "INR", amount: 6100, date: dateIn(0, 12), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Family dinner", merchant: "Paradise", category: "Restaurants", currency: "INR", amount: 4200, date: dateIn(0, 8), account: "ICICI Credit" },
    { type: "EXPENSE", description: "Electricity", merchant: "TSSPDCL", category: "Utilities", currency: "INR", amount: 3400, date: dateIn(0, 6), account: "HDFC Savings", isRecurring: true, frequency: "MONTH" },
    { type: "INCOME", description: "Freelance", merchant: "Client", category: "Business income", currency: "INR", amount: 35000, date: dateIn(0, 10), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "More", category: "Groceries", currency: "INR", amount: 7400, date: dateIn(-1, 11), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Petrol", merchant: "IOC", category: "Fuel", currency: "INR", amount: 3800, date: dateIn(-1, 19), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Groceries", merchant: "Reliance", category: "Groceries", currency: "INR", amount: 9200, date: dateIn(-2, 9), account: "HDFC Savings" },
    { type: "EXPENSE", description: "Diwali gifts", merchant: "Local", category: "Gifts", currency: "INR", amount: 12000, date: dateIn(-2, 22), account: "Cash (INR)" },

    { type: "TRANSFER", description: "Card payment", category: null, currency: "USD", amount: 400, date: dateIn(0, 18), account: "Chase Checking", toAccount: "Amex Gold" },
  ] as const;

  await prisma.expenseTransaction.createMany({
    data: sample.map((row) => {
      const acct = accountMap.get(row.account);
      const toAcct = "toAccount" in row && row.toAccount ? accountMap.get(row.toAccount) : undefined;
      return {
        userId,
        type: row.type as any,
        description: row.description,
        merchant: "merchant" in row ? row.merchant : null,
        categoryId: row.category ? cat(row.category) : null,
        currency: row.currency,
        amount: row.amount,
        date: row.date,
        accountRef: acct?.ref ?? null,
        bankAccountId: acct?.bankId ?? null,
        creditCardId: acct?.cardId ?? null,
        cashHoldingId: acct?.cashId ?? null,
        toAccountRef: toAcct?.ref ?? null,
        tags: "tags" in row ? [...row.tags] : [],
        isRecurring: "isRecurring" in row ? row.isRecurring : false,
        frequency: "frequency" in row ? (row.frequency as any) : null,
      };
    }),
  });

  // Seed sample Budgets
  const sampleBudgets = [
    { name: "Monthly Groceries", currency: "USD", amount: 450, period: "monthly", colour: "#4ade80", pinned: true, categoryIds: [cat("Groceries")] },
    { name: "Dining & Coffee", currency: "USD", amount: 250, period: "monthly", colour: "#fb923c", categoryIds: [cat("Restaurants"), cat("Coffee")] },
    { name: "Rent & Housing", currency: "USD", amount: 1200, period: "monthly", colour: "#60a5fa", pinned: true, categoryIds: [cat("Rent")] },
    { name: "India Living", currency: "INR", amount: 35000, period: "monthly", colour: "#f59e0b", pinned: true, categoryIds: [] },
  ];
  for (const b of sampleBudgets) {
    const existing = await prisma.budget.findFirst({ where: { userId, name: b.name } });
    if (!existing) {
      await prisma.budget.create({
        data: { userId, ...b },
      });
    }
  }

  // Seed sample Goals
  const sampleGoals = [
    { name: "Emergency Fund", currency: "USD", targetAmount: 10000, currentBalance: 4200, colour: "#34d399", icon: "piggy-bank", pinned: true },
    { name: "Travel to Japan", currency: "USD", targetAmount: 4000, currentBalance: 1800, colour: "#f43f5e", icon: "plane", pinned: true },
    { name: "MacBook Pro", currency: "USD", targetAmount: 2500, currentBalance: 1200, colour: "#38bdf8", icon: "laptop" },
  ];
  for (const g of sampleGoals) {
    const existing = await prisma.goal.findFirst({ where: { userId, name: g.name } });
    if (!existing) {
      await prisma.goal.create({
        data: { userId, ...g },
      });
    }
  }
}
