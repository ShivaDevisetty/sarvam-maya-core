// Demo data for every module, so each screen can be tried with something in it.
//   Add (replaces any earlier demo rows):  docker exec sarvam-maya-core-app npm run demo
//   Remove all of it:                      docker exec sarvam-maya-core-app npm run demo -- --remove
// Every row gets an id starting "demo_", so removing never touches real data. Dates are relative to today.
// Local development only: demo files are written to the local storage folder. Passwords live in Bitwarden, not here.
import { PrismaClient } from "@prisma/client";
import { mkdir, readdir, rm, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { encryptField } from "../src/lib/fieldCrypto";

const prisma = new PrismaClient();
const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";
const DEMO = { startsWith: "demo_" };

// UTC midnight n days before today (negative = in the future), and a time on that day.
const day = (n: number) => { const t = new Date(); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - n)); };
// Hours are wall-clock time in the dashboard's home time zone (DASHBOARD_TZ, default America/Chicago, where this
// laptop is), so "10 AM" shows as 10 AM in the browser. The container itself runs in UTC. DST is handled by Intl.
const HOME_TZ = process.env.DASHBOARD_TZ || "America/Chicago";
const tzOffsetMinutes = (date: Date) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: HOME_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - date.getTime()) / 60000;
};
const at = (n: number, hour: number, minute = 0) => { const wall = new Date(day(n).getTime() + (hour * 60 + minute) * 60000); return new Date(wall.getTime() - tzOffsetMinutes(wall) * 60000); };
const monthStart = (back: number) => { const t = new Date(); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - back, 1)); };
const lockedOrNull = (value: string) => { try { return encryptField(value); } catch { return null; } }; // no key set: leave locked fields empty

// A one-page PDF with a title line, so downloads open in a viewer.
function pdf(text: string) {
  const stream = `BT /F1 18 Tf 60 740 Td (${text.replace(/[()\\]/g, "")}) Tj ET BT /F1 11 Tf 60 715 Td (Demo document created by prisma/demoData.ts) Tj ET`;
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => { const at = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out);
}

async function saveFile(userId: string, folder: string, name: string, content: Buffer) {
  const relative = path.join(userId, ...(folder ? [folder] : []), `demo_${name}`);
  await mkdir(path.dirname(path.join(storageRoot, relative)), { recursive: true });
  await writeFile(path.join(storageRoot, relative), content);
  return { providerPath: relative, sizeBytes: content.length };
}

async function remove(userId: string) {
  const where = { userId, id: DEMO };
  // Children and link-holders first.
  await prisma.balanceSnapshot.deleteMany({ where: { userId, OR: [{ id: DEMO }, { recordRef: { contains: ":demo_" } }] } });
  await prisma.transaction.updateMany({ where: { userId, accountRef: { contains: ":demo_" } }, data: { accountRef: null } });
  await prisma.habitLog.deleteMany({ where: { userId, id: DEMO } });
  for (const table of ["calendarEvent", "deadline", "task", "note", "fileRecord", "identityRecord", "habit", "workout", "bodyMeasurement", "dailyLog", "dexaScan", "fitnessGoal", "healthDocument",
    "bankAccount", "creditCard", "loan", "investmentAccount", "cashHolding", "transaction", "cashflowEntry", "financialDocument", "trip", "contact"] as const) {
    await (prisma[table] as any).deleteMany({ where });
  }
  for (const folder of ["", "banking", "fitness"]) {
    const dir = path.join(storageRoot, userId, folder);
    const files = await readdir(dir).catch(() => [] as string[]);
    for (const name of files) if (name.startsWith("demo_")) await rm(path.join(dir, name), { force: true });
  }
}

async function add(userId: string) {
  // ---- Home: Calendar, To-Do, Notes, Files, Identity, Dates & Deadlines ----
  await prisma.calendarEvent.createMany({ data: [
    { id: "demo_ev_1", userId, title: "Dentist check-up", startsAt: at(-2, 10), endsAt: at(-2, 11), location: "Smile Dental, Main St", color: "mint", icon: "activity", category: "Health", reminderEnabled: true },
    { id: "demo_ev_2", userId, title: "Team offsite planning", startsAt: at(-4, 14), endsAt: at(-4, 16), color: "periwinkle", icon: "briefcase", category: "Work", participants: ["Admin", "Priya", "Mark"] },
    { id: "demo_ev_3", userId, title: "Ravi's birthday dinner", startsAt: at(-9, 19), endsAt: at(-9, 22), location: "Paradise Biryani", color: "peach", icon: "cake", category: "Family", participants: ["Ravi", "Amma", "Admin"] },
    { id: "demo_ev_4", userId, title: "Weekly groceries", startsAt: at(-1, 9), endsAt: at(-1, 10), color: "lavender", icon: "calendar", repeatRule: "weekly", category: "Home" },
    { id: "demo_ev_5", userId, title: "Car service", startsAt: at(3, 8, 30), endsAt: at(3, 10), location: "Toyota service centre", color: "lavender", icon: "calendar", category: "Home" },
    { id: "demo_ev_6", userId, title: "Yoga class", startsAt: at(0, 18), endsAt: at(0, 19), color: "mint", icon: "activity", repeatRule: "weekly", category: "Health" },
    { id: "demo_ev_7", userId, title: "Quarterly review", startsAt: at(-12, 11), endsAt: at(-12, 12), color: "periwinkle", icon: "briefcase", category: "Work" },
    { id: "demo_ev_8", userId, title: "Diwali at home", startsAt: at(-21, 0), allDay: true, color: "peach", icon: "cake", category: "Family" },
  ] });

  await prisma.task.createMany({ data: [
    { id: "demo_task_1", userId, title: "Renew car insurance", list: "Home", dueDate: day(-6), important: true },
    { id: "demo_task_2", userId, title: "File FBAR / ITR paperwork", list: "Finance", dueDate: day(-14), important: true, notes: "Collect Form 16 and bank interest certificates" },
    { id: "demo_task_3", userId, title: "Buy protein powder", list: "Groceries" },
    { id: "demo_task_4", userId, title: "Eggs, spinach, Greek yogurt", list: "Groceries" },
    { id: "demo_task_5", userId, title: "Prepare slides for quarterly review", list: "Work", dueDate: day(-11), reminderAt: at(-11, 9) },
    { id: "demo_task_6", userId, title: "Call Amma", list: "Tasks", dueDate: day(0) },
    { id: "demo_task_7", userId, title: "Book flights for Tokyo", list: "Tasks", completed: true },
    { id: "demo_task_8", userId, title: "Fix leaking kitchen tap", list: "Home", dueDate: day(2) },
    { id: "demo_task_9", userId, title: "Check the weekly backup", list: "Tasks", important: true, dueDate: day(-3) },
  ] });

  await prisma.note.createMany({ data: [
    { id: "demo_note_1", userId, title: "Tokyo trip ideas", content: "Shibuya Sky at sunset\nTsukiji outer market breakfast\nDay trip to Nikko\nTeamLab Planets (book ahead)", tags: ["travel", "ideas"] },
    { id: "demo_note_2", userId, title: "Home wifi", content: "Router in the hall cupboard. Guest network: HomeGuest. Password is in Vault, not here.", tags: ["home"] },
    { id: "demo_note_3", userId, title: "Book list", content: "Atomic Habits\nThe Psychology of Money\nDeep Work", tags: ["reading"] },
    { id: "demo_note_4", userId, title: "Gym program notes", content: "Push / Pull / Legs, 5 days a week. Deload every 6th week. Track top sets in Fitness.", tags: ["fitness"] },
    { id: "demo_note_5", userId, title: "Gift ideas", content: "Amma: silk saree, reading glasses\nRavi: running shoes", tags: ["family", "ideas"] },
  ] });

  const photo = await sharp({ create: { width: 800, height: 500, channels: 3, background: "#004741" } })
    .composite([{ input: Buffer.from(`<svg width="800" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fe0a6"/><stop offset="1" stop-color="#5326e0"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><text x="50%" y="52%" font-size="42" font-family="sans-serif" fill="white" text-anchor="middle">Demo photo: Goa beach</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer();
  const files: [string, "PHOTO" | "DOCUMENT" | "OTHER", string, Buffer][] = [
    ["goa-beach.jpg", "PHOTO", "image/jpeg", photo],
    ["rental-agreement.pdf", "DOCUMENT", "application/pdf", pdf("Rental agreement")],
    ["packing-list.txt", "OTHER", "text/plain", Buffer.from("Passport\nChargers\nMedicines\nUmbrella\n")],
  ];
  for (const [i, [name, category, mimeType, content]] of files.entries()) {
    const saved = await saveFile(userId, "", name, content);
    await prisma.fileRecord.create({ data: { id: `demo_file_${i + 1}`, userId, fileName: name, category, mimeType, ...saved } });
  }

  // Identity types are unique per user; skip any the user already has.
  const have = new Set((await prisma.identityRecord.findMany({ where: { userId }, select: { identityType: true } })).map((r) => r.identityType.toLowerCase()));
  const identity = [
    { id: "demo_id_1", identityType: "Passport", idNumber: "Z0000000 (demo)", issueDate: day(1500), expiryDate: day(-2150), status: "Active" },
    { id: "demo_id_2", identityType: "PAN Card", idNumber: "ABCDE0000F (demo)", issueDate: day(3000), expiryKind: "never", status: "Never expires" },
    { id: "demo_id_3", identityType: "Driver's License", idNumber: "D000-0000 (demo)", issueDate: day(1400), expiryDate: day(-60), status: "Active", notes: "Renew online before it lapses" },
    { id: "demo_id_4", identityType: "Health Insurance Card", idNumber: "HIC-000000 (demo)", expiryDate: day(20), status: "Expired" },
  ].filter((r) => !have.has(r.identityType.toLowerCase()));
  await prisma.identityRecord.createMany({ data: identity.map((r, i) => ({ userId, sortOrder: 10 + i, ...r })) });

  await prisma.deadline.createMany({ data: [
    { id: "demo_dl_1", userId, title: "Car insurance renewal", dueDate: day(-6), category: "bill" },
    { id: "demo_dl_2", userId, title: "Income tax filing", dueDate: day(-30), category: "document", notes: "Advance tax instalment too" },
    { id: "demo_dl_3", userId, title: "Netflix annual plan", dueDate: day(-45), category: "subscription" },
    { id: "demo_dl_4", userId, title: "Driver's licence renewal", dueDate: day(-60), category: "document" },
    { id: "demo_dl_5", userId, title: "Electricity bill", dueDate: day(4), category: "bill", completed: true },
  ] });

  // ---- Health: Habits and Fitness ----
  const habits = [["Drink 3 L water", 7, 0.85], ["Read 20 minutes", 5, 0.6], ["Meditate", 7, 0.5], ["No sugar", 6, 0.7], ["Walk 8k steps", 5, 0.75]] as const;
  for (const [i, [name, targetPerWeek, rate]] of habits.entries()) {
    await prisma.habit.create({ data: { id: `demo_habit_${i + 1}`, userId, name, targetPerWeek, createdAt: day(40) } });
    // A fixed pattern (not random) so re-running gives the same week.
    const logs = Array.from({ length: 21 }, (_, n) => n).filter((n) => ((n * 7 + i * 3) % 10) / 10 < rate);
    await prisma.habitLog.createMany({ data: logs.map((n) => ({ id: `demo_hl_${i + 1}_${n}`, habitId: `demo_habit_${i + 1}`, userId, date: day(n) })) });
  }

  const plan: [number, string, number, string, number | null][] = [
    [0, "push", 60, "hard", null], [1, "walk", 40, "easy", 3.6], [2, "pull", 65, "hard", null], [3, "legs", 70, "hard", null], [5, "cardio", 35, "moderate", 6.2],
    [6, "push", 55, "moderate", null], [7, "yoga", 30, "easy", null], [8, "pull", 60, "hard", null], [9, "legs", 75, "hard", null], [11, "hiit", 25, "hard", null],
    [13, "push", 60, "moderate", null], [14, "walk", 50, "easy", 4.4], [15, "pull", 60, "moderate", null], [16, "legs", 70, "hard", null], [18, "sport", 90, "moderate", null],
    [20, "full_body", 55, "moderate", null], [22, "upper", 60, "moderate", null], [23, "lower", 65, "hard", null], [25, "cardio", 40, "moderate", 7.1], [27, "yoga", 35, "easy", null],
    [29, "upper", 60, "moderate", null], [31, "lower", 60, "hard", null],
  ];
  await prisma.workout.createMany({ data: plan.map(([n, type, durationMin, intensity, distanceKm], i) => ({
    id: `demo_wo_${i + 1}`, userId, date: day(n), type, durationMin, intensity, distanceKm, caloriesBurned: Math.round(durationMin * (intensity === "hard" ? 9 : intensity === "moderate" ? 7 : 4.5)), avgHeartRate: intensity === "hard" ? 148 : intensity === "moderate" ? 132 : 108,
    notes: i === 0 ? "New top set on bench: 80 kg x 5" : null,
  })) });

  await prisma.bodyMeasurement.createMany({ data: Array.from({ length: 9 }, (_, i) => ({
    id: `demo_bm_${i + 1}`, userId, date: day(i * 7 + 1), weightKg: Math.round((80.6 + i * 0.45) * 10) / 10, bodyFatPct: Math.round((19.8 + i * 0.3) * 10) / 10,
    waistCm: 84 + Math.round(i * 0.5), chestCm: 101, hipsCm: 97, armsCm: 36.5, thighsCm: 58, restingHeartRate: 60 + Math.floor(i / 3),
  })) });

  // One log per day is allowed; a day that already has a real log keeps it.
  for (let n = 0; n < 14; n++) {
    const exists = await prisma.dailyLog.findFirst({ where: { userId, date: day(n) }, select: { id: true } });
    if (!exists) await prisma.dailyLog.create({ data: { id: `demo_dlog_${n + 1}`, userId, date: day(n), caloriesIn: 2150 + ((n * 137) % 400), proteinG: 150 + ((n * 17) % 45), carbsG: 210 + ((n * 23) % 60), fatG: 60 + ((n * 7) % 20), waterLiters: 2.6 + ((n * 3) % 10) / 10, sleepHours: 6.5 + ((n * 5) % 15) / 10, steps: 6500 + ((n * 1379) % 5500), energy: String(3 + (n % 3)) } });
  }

  const scan = (n: number, v: number) => ({
    userId, scanDate: day(n), facility: "BodySpec Mobile", scannerModel: "GE Lunar iDXA", heightCm: 178, weightKg: 84 - v * 2.6, totalMassKg: 84 - v * 2.6,
    bodyFatPct: 22.4 - v * 2.1, fatMassKg: 18.8 - v * 2.2, leanMassKg: 62.1 + v * 0.4, fatMassIndex: 5.9 - v * 0.7, fatFreeMassIndex: 19.6 + v * 0.1, appendicularLeanMassIndex: 8.7 + v * 0.1,
    boneMineralContentKg: 3.2, boneMineralDensity: 1.24, tScore: 0.6, zScore: 0.4, visceralFatMassKg: 0.72 - v * 0.15, visceralFatAreaCm2: 78 - v * 14,
    androidFatPct: 25.1 - v * 3, gynoidFatPct: 23.4 - v * 1.5, agRatio: 1.07 - v * 0.07, trunkFatPct: 24.2 - v * 2.5, armsFatPct: 17.3 - v * 1.2, legsFatPct: 19.6 - v * 1.4,
    trunkLeanKg: 29.4 + v * 0.2, armsLeanKg: 8.1 + v * 0.1, legsLeanKg: 21.2 + v * 0.1, restingMetabolicRateKcal: 1790 + Math.round(v * 20),
  });
  await prisma.dexaScan.create({ data: { id: "demo_dexa_1", ...scan(110, 0), notes: "Baseline scan" } });
  await prisma.dexaScan.create({ data: { id: "demo_dexa_2", ...scan(12, 1), notes: "After the summer cut" } });

  await prisma.fitnessGoal.createMany({ data: [
    { id: "demo_goal_1", userId, title: "Get to 78 kg", metric: "weight", targetValue: 78, startValue: 84.2, deadline: day(-75) },
    { id: "demo_goal_2", userId, title: "Train 5 times a week", metric: "workouts_per_week", targetValue: 5 },
    { id: "demo_goal_3", userId, title: "Body fat under 18%", metric: "body_fat", targetValue: 18, startValue: 22.4, deadline: day(-120) },
    { id: "demo_goal_4", userId, title: "Bench press 100 kg", metric: "custom", targetValue: 100, startValue: 70, currentValue: 82.5 },
    { id: "demo_goal_5", userId, title: "Sleep 7.5 h a night", metric: "sleep", targetValue: 7.5, status: "achieved" },
  ] });

  for (const [i, [docType, title, ownerRef]] of ([["dexa_report", "DEXA report (baseline)", "dexa:demo_dexa_1"], ["dexa_report", "DEXA report (follow-up)", "dexa:demo_dexa_2"], ["blood_test", "Annual blood panel", null]] as const).entries()) {
    const saved = await saveFile(userId, "fitness", `health-${i + 1}.pdf`, pdf(title));
    await prisma.healthDocument.create({ data: { id: `demo_hdoc_${i + 1}`, userId, docType, title, docDate: day(i === 0 ? 110 : i === 1 ? 12 : 40), ownerRef, fileName: `${title}.pdf`, mimeType: "application/pdf", ...saved } });
  }

  // ---- Money: Banking & Accounts (Expenses & Spending already has its own seed) ----
  await prisma.bankAccount.createMany({ data: [
    { id: "demo_acct_1", userId, accountName: "Everyday checking", institution: "Chase", accountType: "checking", last4: "4821", currency: "USD", currentBalance: 4820.55, openedDate: day(2200), website: "https://www.chase.com", customerService: "1-800-935-9935", accountNumberEnc: lockedOrNull("000123454821"), routingNumberEnc: lockedOrNull("021000021") },
    { id: "demo_acct_2", userId, accountName: "High-yield savings", institution: "Ally Bank", accountType: "savings", last4: "7730", currency: "USD", currentBalance: 12300, apy: 4.2, openedDate: day(900) },
    { id: "demo_acct_3", userId, accountName: "HDFC salary account", institution: "HDFC Bank", accountType: "savings", last4: "0912", currency: "INR", currentBalance: 245000, apy: 3, accountNumberEnc: lockedOrNull("50100000000912") },
  ] });
  await prisma.creditCard.createMany({ data: [
    { id: "demo_card_1", userId, cardName: "Sapphire Preferred", issuer: "Chase", last4: "1188", currency: "USD", creditLimit: 12000, currentBalance: 1840.32, apr: 21.49, expiration: "08/29", annualFee: 95, rewardsType: "Points", autopay: "statement", statementDay: 22, paymentDueDay: 15, accountNumberEnc: lockedOrNull("4147000000001188") },
    { id: "demo_card_2", userId, cardName: "Regalia Gold", issuer: "HDFC Bank", last4: "5521", currency: "INR", creditLimit: 300000, currentBalance: 42500, apr: 43.2, expiration: "11/28", annualFee: 2500, rewardsType: "Reward points", autopay: "full", statementDay: 5, paymentDueDay: 25 },
  ] });
  await prisma.loan.createMany({ data: [
    { id: "demo_loan_1", userId, lender: "Toyota Financial", loanType: "auto", currency: "USD", originalAmount: 28000, currentBalance: 17950, interestRate: 5.9, monthlyPayment: 520, startDate: day(760), endDate: day(-1065), loanNumberEnc: lockedOrNull("TF-000-9981") },
    { id: "demo_loan_2", userId, lender: "HDFC Bank", loanType: "auto", currency: "INR", originalAmount: 900000, currentBalance: 420000, interestRate: 9.1, monthlyPayment: 18650, startDate: day(1100), endDate: day(-720) },
  ] });
  await prisma.investmentAccount.createMany({ data: [
    { id: "demo_inv_1", userId, institution: "Fidelity", accountType: "401k", accountName: "Work 401(k)", last4: "3301", currency: "USD", currentValue: 58400, contributions: 46000, costBasis: 49000, beneficiary: "Spouse" },
    { id: "demo_inv_2", userId, institution: "Robinhood", accountType: "brokerage", accountName: "Index funds", currency: "USD", currentValue: 9850, contributions: 8200, costBasis: 8200 },
    { id: "demo_inv_3", userId, institution: "Zerodha", accountType: "brokerage", accountName: "Mutual funds (SIP)", currency: "INR", currentValue: 380000, contributions: 310000, costBasis: 310000 },
  ] });
  await prisma.cashHolding.createMany({ data: [
    { id: "demo_cash_1", userId, name: "Wallet", holdingType: "wallet", currency: "USD", amount: 120, location: "Everyday wallet" },
    { id: "demo_cash_2", userId, name: "Home safe", holdingType: "cash_at_home", currency: "INR", amount: 25000, location: "Bedroom cupboard" },
  ] });
  await prisma.transaction.createMany({ data: [
    { id: "demo_tx_1", userId, type: "income", amount: 6200, currency: "USD", merchant: "Employer payroll", category: "Salary", accountRef: "accounts:demo_acct_1", date: day(14) },
    { id: "demo_tx_2", userId, type: "expense", amount: 1850, currency: "USD", merchant: "Parkview Apartments", category: "Rent", accountRef: "accounts:demo_acct_1", date: day(28) },
    { id: "demo_tx_3", userId, type: "expense", amount: 142.37, currency: "USD", merchant: "Costco", category: "Groceries", accountRef: "cards:demo_card_1", date: day(3) },
    { id: "demo_tx_4", userId, type: "transfer", amount: 1000, currency: "USD", merchant: "To savings", category: "Savings", accountRef: "accounts:demo_acct_2", date: day(13) },
    { id: "demo_tx_5", userId, type: "expense", amount: 520, currency: "USD", merchant: "Toyota Financial", category: "Car loan", accountRef: "loans:demo_loan_1", date: day(10) },
    { id: "demo_tx_6", userId, type: "income", amount: 185000, currency: "INR", merchant: "Rent received", category: "Rental income", accountRef: "accounts:demo_acct_3", date: day(8) },
    { id: "demo_tx_7", userId, type: "expense", amount: 18650, currency: "INR", merchant: "HDFC car loan EMI", category: "Car loan", accountRef: "loans:demo_loan_2", date: day(5) },
    { id: "demo_tx_8", userId, type: "expense", amount: 4299, currency: "INR", merchant: "BigBasket", category: "Groceries", accountRef: "cards:demo_card_2", date: day(2) },
    { id: "demo_tx_9", userId, type: "refund", amount: 59.99, currency: "USD", merchant: "Amazon", category: "Shopping", accountRef: "cards:demo_card_1", date: day(6) },
    { id: "demo_tx_10", userId, type: "deposit", amount: 10000, currency: "INR", merchant: "SIP top-up", category: "Investments", accountRef: "investments:demo_inv_3", date: day(20) },
  ] });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_1", userId, direction: "RECEIVABLE", person: "Ravi", description: "Concert tickets", amount: 180, currency: "USD", dueDate: day(-10), payments: { create: [{ id: "demo_cfp_1", amount: 80, paidOn: day(5), note: "Venmo" }] } } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_2", userId, direction: "RECEIVABLE", person: "Suresh", description: "Hand loan for his move", amount: 50000, currency: "INR", dueDate: day(7) } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_3", userId, direction: "PAYABLE", person: "Priya", description: "Goa villa share", amount: 12000, currency: "INR", dueDate: day(-3) } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_4", userId, direction: "PAYABLE", person: "Mark", description: "Dinner split", amount: 64.5, currency: "USD", payments: { create: [{ id: "demo_cfp_2", amount: 64.5, paidOn: day(1), note: "Zelle" }] } } });
  for (const [i, [docType, title, ownerRef]] of ([["bank_statement", "Chase statement (last month)", "accounts:demo_acct_1"], ["credit_card_statement", "Sapphire statement", "cards:demo_card_1"], ["loan_agreement", "Car loan agreement", "loans:demo_loan_2"], ["tax_document", "Form 16", null]] as const).entries()) {
    const saved = await saveFile(userId, "banking", `bank-${i + 1}.pdf`, pdf(title));
    await prisma.financialDocument.create({ data: { id: `demo_fdoc_${i + 1}`, userId, docType, title, docDate: day(20 + i * 10), ownerRef, fileName: `${title}.pdf`, mimeType: "application/pdf", ...saved } });
  }
  // Five months of balance history so the net-worth line has a shape; this month is captured from the live records.
  const balances: [string, string, string, number, number][] = [
    ["accounts", "demo_acct_1", "USD", 4820.55, -300], ["accounts", "demo_acct_2", "USD", 12300, -900], ["accounts", "demo_acct_3", "INR", 245000, -12000],
    ["cards", "demo_card_1", "USD", 1840.32, 150], ["cards", "demo_card_2", "INR", 42500, 3000], ["loans", "demo_loan_1", "USD", 17950, 430], ["loans", "demo_loan_2", "INR", 420000, 15000],
    ["investments", "demo_inv_1", "USD", 58400, -1400], ["investments", "demo_inv_2", "USD", 9850, -300], ["investments", "demo_inv_3", "INR", 380000, -9000], ["cash", "demo_cash_1", "USD", 120, 0], ["cash", "demo_cash_2", "INR", 25000, 0],
  ];
  await prisma.balanceSnapshot.createMany({ data: balances.flatMap(([section, id, currency, now, step]) => [1, 2, 3, 4, 5].map((back) => ({
    id: `demo_snap_${id}_${back}`, userId, recordRef: `${section}:${id}`, section, currency, balance: Math.max(0, Math.round((now + step * back) * 100) / 100), capturedOn: monthStart(back),
  }))) });

  // ---- Family & Contacts: Trips (a lifetime bucket list) and Contacts ----
  const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`;
  await prisma.trip.createMany({ data: [
    { id: "demo_trip_1", userId, title: "Goa long weekend", destination: "Goa, India", country: "India", countryCode: "IN", status: "visited", category: "Beach", startDate: day(75), endDate: day(71), lat: 15.2993, lng: 74.124, geocodedFor: "Goa, India", notes: "Villa in Assagao with Priya and Ravi" },
    { id: "demo_trip_2", userId, title: "Tokyo in autumn", destination: "Tokyo, Japan", country: "Japan", countryCode: "JP", status: "planned", favorite: true, category: "City", startDate: day(-24), endDate: day(-33), lat: 35.6762, lng: 139.6503, geocodedFor: "Tokyo, Japan", notes: "JR pass bought. Hotel in Shinjuku. Autumn leaves at Rikugien.", links: [wiki("Tokyo")] },
    { id: "demo_trip_3", userId, title: "New York for New Year", destination: "New York, USA", country: "United States", countryCode: "US", status: "planned", category: "City", startDate: day(-92), endDate: day(-97), lat: 40.7128, lng: -74.006, geocodedFor: "New York, USA", notes: "Times Square ball drop, then brunch in the West Village." },
    { id: "demo_trip_4", userId, title: "Hyderabad family visit", destination: "Hyderabad, India", country: "India", countryCode: "IN", status: "visited", category: "Heritage", startDate: day(200), endDate: day(186), lat: 17.385, lng: 78.4867, geocodedFor: "Hyderabad, India", notes: "Charminar at dawn, biryani at Paradise." },
    { id: "demo_trip_5", userId, title: "Santorini", destination: "Santorini", country: "Greece", countryCode: "GR", status: "dream", favorite: true, category: "Beach", lat: 36.3932, lng: 25.4615, geocodedFor: "Santorini", notes: "Sunset at Oia, the caldera hike from Fira, a night in a cave hotel.", links: [wiki("Santorini")] },
    { id: "demo_trip_6", userId, title: "Machu Picchu", destination: "Machu Picchu", country: "Peru", countryCode: "PE", status: "dream", favorite: true, category: "Wonder", lat: -13.1631, lng: -72.545, geocodedFor: "Machu Picchu", notes: "Walk the Inca Trail in four days and arrive through the Sun Gate.", links: [wiki("Machu_Picchu")] },
    { id: "demo_trip_7", userId, title: "Northern lights", destination: "Tromsø", country: "Norway", countryCode: "NO", status: "dream", category: "Nature", lat: 69.6492, lng: 18.9553, geocodedFor: "Tromsø", notes: "Aurora season is September to March. Husky sledding, a fjord cruise.", links: [wiki("Aurora")] },
    { id: "demo_trip_8", userId, title: "Kyoto", destination: "Kyoto", country: "Japan", countryCode: "JP", status: "dream", category: "Heritage", lat: 35.0116, lng: 135.7681, geocodedFor: "Kyoto", notes: "Fushimi Inari early morning, the Arashiyama bamboo grove, a ryokan stay." },
    { id: "demo_trip_9", userId, title: "Kedarnath", destination: "Kedarnath", country: "India", countryCode: "IN", status: "dream", favorite: true, category: "Spiritual", lat: 30.7346, lng: 79.0669, geocodedFor: "Kedarnath", notes: "The trek from Gaurikund; temple opens around May.", links: [wiki("Kedarnath_Temple")] },
    { id: "demo_trip_10", userId, title: "The great migration", destination: "Serengeti", country: "Tanzania", countryCode: "TZ", status: "dream", category: "Adventure", lat: -2.3333, lng: 34.8333, geocodedFor: "Serengeti", notes: "July to October for river crossings. Hot-air balloon at sunrise." },
    { id: "demo_trip_11", userId, title: "Queenstown", destination: "Queenstown", country: "New Zealand", countryCode: "NZ", status: "dream", category: "Adventure", lat: -45.0312, lng: 168.6626, geocodedFor: "Queenstown", notes: "Milford Sound day trip, the Kawarau bungy." },
    { id: "demo_trip_12", userId, title: "Iceland ring road", destination: "Reykjavík", country: "Iceland", countryCode: "IS", status: "dream", category: "Nature", lat: 64.1466, lng: -21.9426, geocodedFor: "Reykjavík", notes: "Ten days around Route 1: waterfalls, black beaches, glacier lagoon." },
  ] });

  // Birthdays are placed relative to today so "coming up" always has something in it.
  const bday = (inDays: number, age: number) => { const d = day(-inDays); return new Date(Date.UTC(d.getUTCFullYear() - age, d.getUTCMonth(), d.getUTCDate())); };
  await prisma.contact.createMany({ data: [
    { id: "demo_ct_1", userId, name: "Amma", relationship: "family", phone: "+91 98480 00001", birthday: bday(0, 61), city: "Hyderabad", lastContacted: day(1), notes: "Call every Sunday" },
    { id: "demo_ct_2", userId, name: "Ravi Kumar", relationship: "family", phone: "+91 98480 00002", email: "ravi@example.com", birthday: bday(9, 34), anniversary: bday(40, 6), city: "Bengaluru", lastContacted: day(12) },
    { id: "demo_ct_3", userId, name: "Priya Sharma", relationship: "friend", phone: "+1 415 555 0103", email: "priya@example.com", birthday: bday(23, 32), company: "Google", city: "San Francisco", lastContacted: day(5) },
    { id: "demo_ct_4", userId, name: "Mark Johnson", relationship: "colleague", email: "mark@example.com", company: "Engineering manager", city: "Austin", lastContacted: day(2) },
    { id: "demo_ct_5", userId, name: "Dr. Anjali Rao", relationship: "professional", phone: "+1 512 555 0105", company: "Family doctor", city: "Austin", lastContacted: day(120) },
    { id: "demo_ct_6", userId, name: "Suresh Reddy", relationship: "friend", phone: "+91 98480 00006", birthday: bday(150, 36), city: "Chennai", lastContacted: day(200), notes: "Owes me for the move (see Cashflow)" },
    { id: "demo_ct_7", userId, name: "Linda Park", relationship: "neighbour", phone: "+1 512 555 0107", city: "Austin", notes: "Has a spare key" },
    { id: "demo_ct_8", userId, name: "Karthik (CA)", relationship: "professional", email: "karthik.ca@example.com", company: "Chartered accountant", city: "Hyderabad", lastContacted: day(60) },
  ] });
}

async function main() {
  const owner = await prisma.user.findUnique({ where: { email: "admin@dashboard.local" }, select: { id: true } });
  if (!owner) throw new Error("admin@dashboard.local not found; run the seed first");
  await remove(owner.id);
  if (process.argv.includes("--remove")) { console.log("Demo data removed."); return; }
  await add(owner.id);
  console.log("Demo data added. Remove it with: npm run demo -- --remove");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
