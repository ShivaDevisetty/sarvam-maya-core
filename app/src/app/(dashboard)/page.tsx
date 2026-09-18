import Link from "next/link";
import { CalendarDays, CheckCircle2, ChevronRight, Clock3, Dumbbell, ListTodo, Plus, Sparkles } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; name?: string | null };
  const now = new Date();
  const weekAhead = new Date(now);
  weekAhead.setDate(weekAhead.getDate() + 7);

  const [openTasks, completedTasks, upcomingEvents, openDeadlines, latestFitness] = await Promise.all([
    prisma.task.count({ where: { userId: user.id, completed: false } }),
    prisma.task.count({ where: { userId: user.id, completed: true } }),
    prisma.calendarEvent.findMany({
      where: { OR: [{ userId: user.id }, { shared: true }], startsAt: { gte: now, lt: weekAhead } },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
    prisma.deadline.findMany({ where: { userId: user.id, completed: false }, orderBy: { dueDate: "asc" }, take: 4 }),
    prisma.fitnessEntry.findFirst({ where: { userId: user.id }, orderBy: { date: "desc" } }),
  ]);

  const firstName = user.name?.split(" ")[0] || "there";
  const taskTotal = openTasks + completedTasks;
  const taskProgress = taskTotal ? Math.round((completedTasks / taskTotal) * 100) : 0;

  return (
    <div className="min-h-screen bg-surface-muted p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-accent"><Sparkles size={16} /> {formatDate(now)}</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Good morning, {firstName}</h1>
            <p className="mt-2 text-sm text-gray-500">Here is the shape of your week so far.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/tasks" className="flex items-center gap-2 rounded-card border border-surface-muted bg-surface px-4 py-2.5 text-sm font-medium hover:bg-surface-muted"><Plus size={16} /> Add task</Link>
            <Link href="/calendar" className="flex items-center gap-2 rounded-card bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"><CalendarDays size={16} /> New event</Link>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={<ListTodo size={19} />} label="Open tasks" value={String(openTasks)} detail={`${taskProgress}% complete`} href="/tasks" />
          <MetricCard icon={<CalendarDays size={19} />} label="Next 7 days" value={String(upcomingEvents.length)} detail="calendar events" href="/calendar" />
          <MetricCard icon={<Clock3 size={19} />} label="Deadlines" value={String(openDeadlines.length)} detail="need attention" href="/deadlines" />
          <MetricCard icon={<Dumbbell size={19} />} label="Latest weight" value={latestFitness?.weightKg ? `${latestFitness.weightKg} kg` : "--"} detail={latestFitness ? `logged ${formatShortDate(latestFitness.date)}` : "No entry yet"} href="/fitness" />
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-card border border-surface-muted bg-surface p-5 sm:p-6">
            <SectionHeader icon={<CalendarDays size={18} />} title="Coming up" action="Open calendar" href="/calendar" />
            {upcomingEvents.length === 0 ? <EmptyMessage text="Your next seven days are clear." href="/calendar" action="Plan something" /> : <div className="mt-5 space-y-3">{upcomingEvents.map((event) => <div key={event.id} className="flex items-center gap-4 rounded-card bg-surface-muted p-3"><div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-surface text-accent"><span className="text-[10px] font-semibold uppercase">{new Date(event.startsAt).toLocaleDateString(undefined, { month: "short" })}</span><span className="text-lg font-bold leading-5">{new Date(event.startsAt).getDate()}</span></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{event.title}</p><p className="mt-1 text-xs text-gray-500">{formatTime(event.startsAt)}{event.location ? ` · ${event.location}` : ""}</p></div></div>)}</div>}
          </section>

          <section className="rounded-card border border-surface-muted bg-surface p-5 sm:p-6">
            <SectionHeader icon={<ListTodo size={18} />} title="Task pulse" action="View all" href="/tasks" />
            <div className="mt-6 flex items-center gap-5"><div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--accent-color) ${taskProgress}%, var(--surface-muted) 0)` }}><div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-xl font-bold">{taskProgress}%</div></div><div><p className="text-sm font-medium">{completedTasks} of {taskTotal || 0} tasks complete</p><p className="mt-1 text-xs leading-5 text-gray-500">Keep the small promises visible. Your next action is waiting in To Do.</p></div></div>
            <div className="mt-6 border-t border-surface-muted pt-4"><Link href="/tasks" className="flex items-center justify-between text-sm font-medium text-accent">Open My Day <ChevronRight size={16} /></Link></div>
          </section>
        </div>

        <section className="mt-6 rounded-card border border-surface-muted bg-surface p-5 sm:p-6">
          <SectionHeader icon={<Clock3 size={18} />} title="Deadlines to watch" action="See deadlines" href="/deadlines" />
          {openDeadlines.length === 0 ? <EmptyMessage text="No open deadlines." href="/deadlines" action="Add a deadline" /> : <div className="mt-4 grid gap-3 md:grid-cols-2">{openDeadlines.map((deadline) => <div key={deadline.id} className="flex items-center justify-between rounded-card border border-surface-muted p-4"><div><p className="text-sm font-medium">{deadline.title}</p><p className="mt-1 text-xs text-gray-500">Due {formatShortDate(deadline.dueDate)}{deadline.category ? ` · ${deadline.category}` : ""}</p></div><span className="h-2 w-2 rounded-full bg-amber-500" /></div>)}</div>}
        </section>

        <div className="mt-6 flex items-center gap-3 rounded-card border border-accent/20 bg-accent/5 p-4 text-sm text-gray-600"><CheckCircle2 className="shrink-0 text-accent" size={19} /><span>Your dashboard is private to your account. Shared calendar events appear here automatically.</span></div>
      </div>
    </div>
  );
}

function MetricCard({ icon, label, value, detail, href }: { icon: React.ReactNode; label: string; value: string; detail: string; href: string }) {
  return <Link href={href} className="group rounded-card border border-surface-muted bg-surface p-5 transition-colors hover:border-accent/40"><div className="mb-5 flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-accent">{icon}</span><ChevronRight size={16} className="text-gray-300 transition-transform group-hover:translate-x-1 group-hover:text-accent" /></div><p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-gray-500">{detail}</p></Link>;
}

function SectionHeader({ icon, title, action, href }: { icon: React.ReactNode; title: string; action: string; href: string }) {
  return <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold">{icon}<span>{title}</span></h2><Link href={href} className="flex items-center gap-1 text-xs font-medium text-accent">{action}<ChevronRight size={14} /></Link></div>;
}

function EmptyMessage({ text, action, href }: { text: string; action: string; href: string }) {
  return <div className="mt-5 rounded-card bg-surface-muted p-6 text-center text-sm text-gray-500"><p>{text}</p><Link href={href} className="mt-2 inline-block text-xs font-medium text-accent">{action}</Link></div>;
}

function formatDate(date: Date) { return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }); }
function formatShortDate(value: Date | string) { return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
function formatTime(value: Date | string) { return new Date(value).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); }
