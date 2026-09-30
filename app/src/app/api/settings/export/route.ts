import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Locked fields (account, routing, loan numbers) are left out: the ciphertext is useless without the server key.
const stripLocked = (rows: Record<string, unknown>[]) => rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !key.endsWith("Enc"))));

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  if (!(await canAccessModule(userId, role, "SETTINGS"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const dataId = await dataOwnerOf(userId); // the shared records; the profile below stays this account's own

  const [profile, tasks, notes, deadlines, habits, fitness, events, files, bankAccounts, creditCards, loans, investments, cash, transactions, documents, trips, cashflow, snapshots] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phoneNumber: true, profilePhotoUrl: true, nickname: true, role: true, timezone: true, country: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, twoFactorOn: true, createdAt: true, updatedAt: true } }),
    prisma.task.findMany({ where: { userId: dataId } }), prisma.note.findMany({ where: { userId: dataId } }), prisma.deadline.findMany({ where: { userId: dataId } }), prisma.habit.findMany({ where: { userId: dataId }, include: { logs: true } }), Promise.all([prisma.workout.findMany({ where: { userId: dataId } }), prisma.bodyMeasurement.findMany({ where: { userId: dataId } }), prisma.dailyLog.findMany({ where: { userId: dataId } }), prisma.dexaScan.findMany({ where: { userId: dataId } }), prisma.fitnessGoal.findMany({ where: { userId: dataId } }), prisma.healthDocument.findMany({ where: { userId: dataId }, select: { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileName: true, sizeBytes: true, notes: true, createdAt: true } }), prisma.dietPlan.findMany({ where: { userId: dataId }, include: { meals: true } }), prisma.fitnessEntry.findMany({ where: { userId: dataId } })]).then(([workouts, body, daily, dexa, goals, documents, dietPlan, legacyEntries]) => ({ workouts, body, daily, dexa, goals, documents, dietPlan, legacyEntries })), prisma.calendarEvent.findMany({ where: { userId: dataId } }), prisma.fileRecord.findMany({ where: { userId: dataId } }), prisma.bankAccount.findMany({ where: { userId: dataId } }), prisma.creditCard.findMany({ where: { userId: dataId } }), prisma.loan.findMany({ where: { userId: dataId } }), prisma.investmentAccount.findMany({ where: { userId: dataId } }), prisma.cashHolding.findMany({ where: { userId: dataId } }), prisma.transaction.findMany({ where: { userId: dataId } }), prisma.financialDocument.findMany({ where: { userId: dataId }, select: { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileName: true, sizeBytes: true, notes: true, createdAt: true } }), prisma.trip.findMany({ where: { userId: dataId } }), prisma.cashflowEntry.findMany({ where: { userId: dataId }, include: { payments: true } }), prisma.balanceSnapshot.findMany({ where: { userId: dataId } }),
  ]);
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), profile, tasks, notes, deadlines, habits, fitness, events, files, banking: { accounts: stripLocked(bankAccounts), cards: stripLocked(creditCards), loans: stripLocked(loans), investments, cash, transactions, documents, cashflow, snapshots }, trips }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="personal-dashboard-backup-${new Date().toISOString().slice(0, 10)}.json"` } });
}
