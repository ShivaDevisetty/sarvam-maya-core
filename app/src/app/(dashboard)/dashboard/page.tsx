import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardView, { type DashboardData } from "@/components/DashboardView";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as any).id;
  const role = (session.user as any).role as "ADMIN" | "USER";
  const [user, canHabits, canFinance, canDeadlines, canFitness] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    canAccessModule(userId, role, "HABITS"), canAccessModule(userId, role, "FINANCE"), canAccessModule(userId, role, "DEADLINES"), canAccessModule(userId, role, "FITNESS"),
  ]);
  const now = new Date();
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 7);
  const [habitLogs, transactions, deadlines, workouts, activity] = await Promise.all([
    canHabits ? prisma.habitLog.count({ where: { userId, date: { gte: weekStart, lt: weekEnd }, completed: true } }) : 0,
    canFinance ? prisma.transaction.findMany({ where: { userId, date: { gte: weekStart, lt: weekEnd }, type: "expense" }, select: { amount: true, currency: true } }) : [],
    canDeadlines ? prisma.deadline.findMany({ where: { userId, completed: false, dueDate: { gte: now } }, orderBy: { dueDate: "asc" }, take: 5, select: { id: true, title: true, dueDate: true, category: true } }) : [],
    canFitness ? prisma.fitnessEntry.count({ where: { userId, date: { gte: weekStart, lt: weekEnd }, workoutDone: true } }) : 0,
    prisma.activityLog.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, module: true, action: true, summary: true, createdAt: true } }),
  ]);
  const spending = transactions.reduce((sum, item) => sum + Number(item.amount), 0);
  const data: DashboardData = { name: user?.name || "there", habitLogs, spending, spendingCurrency: transactions[0]?.currency || "INR", deadlineCount: deadlines.length, workouts, deadlines: deadlines.map((item) => ({ ...item, dueDate: item.dueDate.toISOString() })), activity: activity.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) };
  return <DashboardView data={data} />;
}
