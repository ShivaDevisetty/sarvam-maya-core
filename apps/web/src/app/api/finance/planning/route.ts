import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { isDateKey } from "@/lib/budgetPeriods";
import { CURRENCIES } from "@/lib/expensesTypes";
import { paydayFor } from "@/lib/paydayServer";
import { prisma } from "@/lib/prisma";
import { isSalaryPlan, MAX_PLANS, readSalaryPlans, versionOf, withSalaryPlan, withoutSalaryPlan, type SalaryPlan } from "@/lib/planningPreferences";

async function owner() { const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined; return user?.id && isAuthorizedUser(user.role) ? user.id : null; }
async function readState(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { preferences: true } });
  return readSalaryPlans(user?.preferences);
}
const transactionOptions = { maxWait: 5_000, timeout: 5_000 } as const;
function transactionFailure(error: unknown) {
  const code = (error as { code?: unknown })?.code;
  return code === "P2028" || code === "P2034"
    ? NextResponse.json({ error: "Planning is busy; please retry." }, { status: 503 })
    : NextResponse.json({ error: "Planning could not be saved." }, { status: 500 });
}
// GET                              the saved plans
// GET ?currency=USD&today=YYYY-MM-DD  Safe until payday in that currency, as the Planning screen works it out (paydayServer.ts)
export async function GET(req: NextRequest) {
  const id = await owner(); if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { salaryPlans, preferences } = await readState(id);
  const currency = req.nextUrl.searchParams.get("currency"), today = req.nextUrl.searchParams.get("today") ?? "";
  if (currency === null) return NextResponse.json({ salaryPlans });
  if (!(CURRENCIES as readonly string[]).includes(currency) || !isDateKey(today) || today < "2000-01-01" || today >= "2100-01-01") return NextResponse.json({ error: "Pick a currency and a date" }, { status: 400 });
  return NextResponse.json(await paydayFor(id, preferences, currency, today));
}
// PUT { ...plan, base? }  saves it. `base` is the version the change was made from: if the plan has moved on since (another
// tab or device, or a save that was slow to arrive) it's refused with 409 and the plan as it is now.
export async function PUT(req: NextRequest) {
  const id = await owner(); if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null); if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  const p = body as Partial<SalaryPlan>, a = p.allocations as Partial<SalaryPlan["allocations"]> | undefined;
  const plan: SalaryPlan = { id: typeof p.id === "string" && p.id ? p.id.slice(0, 64) : crypto.randomUUID(), name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 80) : "Main salary", payday: Number(p.payday), ...(p.schedule === undefined ? {} : { schedule: p.schedule }), allocations: { bills: Number(a?.bills), savings: Number(a?.savings), discretionary: Number(a?.discretionary) }, active: p.active !== false };
  if (!isSalaryPlan(plan)) return NextResponse.json({ error: "Check the payday, and that the allocations total 100%." }, { status: 400 });
  try {
    const { saved, conflict, full } = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ preferences: unknown }[]>`SELECT "preferences" FROM "users" WHERE "id" = ${id} FOR UPDATE`;
      const find = (preferences: unknown) => readSalaryPlans(preferences).salaryPlans.find((item) => item.id === plan.id);
      const base = (body as { base?: unknown }).base;
      if (base !== undefined && base !== versionOf(rows[0]?.preferences, plan.id)) return { saved: find(rows[0]?.preferences), conflict: true, full: false };
      if (!find(rows[0]?.preferences) && readSalaryPlans(rows[0]?.preferences).salaryPlans.length >= MAX_PLANS) return { saved: undefined, conflict: false, full: true };
      const next = withSalaryPlan(rows[0]?.preferences, plan);
      await tx.user.update({ where: { id }, data: { preferences: next as Prisma.InputJsonValue } });
      return { saved: find(next), conflict: false, full: false };
    }, transactionOptions);
    if (full) return NextResponse.json({ error: `You have ${MAX_PLANS} plans. Delete one first.` }, { status: 400 });
    if (conflict) return NextResponse.json({ error: "Your plan was changed meanwhile. Here it is as saved: change it again if you still want to.", plan: saved ?? null }, { status: 409 });
    return NextResponse.json(saved ?? plan);
  } catch (error) { return transactionFailure(error); }
}
export async function DELETE(req: NextRequest) {
  const id = await owner(); if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null), planId = body && typeof body === "object" ? (body as { id?: unknown }).id : null;
  if (typeof planId !== "string" || !planId) return NextResponse.json({ error: "A salary plan id is required" }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ preferences: unknown }[]>`SELECT "preferences" FROM "users" WHERE "id" = ${id} FOR UPDATE`;
      await tx.user.update({ where: { id }, data: { preferences: withoutSalaryPlan(rows[0]?.preferences, planId) as Prisma.InputJsonValue } });
    }, transactionOptions);
  } catch (error) { return transactionFailure(error); }
  return NextResponse.json({ ok: true });
}
