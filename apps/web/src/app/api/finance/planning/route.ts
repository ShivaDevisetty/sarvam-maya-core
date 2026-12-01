import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { isDateKey } from "@/lib/budgetPeriods";
import { CURRENCIES } from "@/lib/expensesTypes";
import { paydayFor } from "@/lib/paydayServer";
import { prisma } from "@/lib/prisma";
import { isSalaryPlan, readSalaryPlans, withSalaryPlan, withoutSalaryPlan, type SalaryPlan } from "@/lib/planningPreferences";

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
  if (!(CURRENCIES as readonly string[]).includes(currency) || !isDateKey(today)) return NextResponse.json({ error: "Pick a currency and a date" }, { status: 400 });
  return NextResponse.json(await paydayFor(id, preferences, currency, today));
}
export async function PUT(req: NextRequest) {
  const id = await owner(); if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null); if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  const p = body as Partial<SalaryPlan>, a = p.allocations as Partial<SalaryPlan["allocations"]> | undefined;
  const plan: SalaryPlan = { id: typeof p.id === "string" && p.id ? p.id.slice(0, 64) : crypto.randomUUID(), name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 80) : "Main salary", payday: Number(p.payday), ...(p.schedule === undefined ? {} : { schedule: p.schedule }), ...(p.rev === undefined ? {} : { rev: p.rev }), allocations: { bills: Number(a?.bills), savings: Number(a?.savings), discretionary: Number(a?.discretionary) }, active: p.active !== false };
  if (!isSalaryPlan(plan)) return NextResponse.json({ error: "Check the payday, and that the allocations total 100%." }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ preferences: unknown }[]>`SELECT "preferences" FROM "users" WHERE "id" = ${id} FOR UPDATE`;
      await tx.user.update({ where: { id }, data: { preferences: withSalaryPlan(rows[0]?.preferences, plan) as Prisma.InputJsonValue } });
    }, transactionOptions);
  } catch (error) { return transactionFailure(error); }
  return NextResponse.json(plan);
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
