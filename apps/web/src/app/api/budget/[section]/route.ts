import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SECTIONS } from "@/lib/bankingSections";
import { toDto as toBankingDto } from "@/lib/bankingServer";

type Ctx = { params: Promise<{ section: string }> };

const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

async function getAuth() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: bad("Unauthorized", 401) };
  const role = (session.user as any).role;
  if (!isAdmin(role)) return { error: bad("Forbidden", 403) };
  const signedInId = (session.user as any).id as string;
  const userId = await dataOwnerOf(signedInId);
  return { userId, actorId: signedInId };
}

function toDto(section: string, row: any) {
  if (section === "subscriptions") {
    return {
      id: row.id,
      name: row.name,
      amount: Number(row.amount) || 0,
      currency: row.currency || "USD",
      billingCycle: row.billingCycle || "monthly",
      nextRenewal: row.nextRenewal ? new Date(row.nextRenewal).toISOString().slice(0, 10) : "",
      active: row.active ? "true" : "false",
      notes: row.notes || "",
    };
  }
  if (section === "scheduled") {
    return {
      id: row.id,
      name: row.name,
      amount: Number(row.amount) || 0,
      currency: row.currency || "USD",
      dueDate: row.dueDate ? new Date(row.dueDate).toISOString().slice(0, 10) : "",
      recurring: row.recurring ? "true" : "false",
      paid: row.paid ? "true" : "false",
      shared: row.shared ? "true" : "false",
    };
  }
  if (section === "loans") {
    return toBankingDto(SECTIONS.loans, row);
  }
  if (section === "budgets") {
    return {
      id: row.id,
      name: row.name,
      amount: Number(row.amount) || 0,
      currency: row.currency || "USD",
      period: row.period || "monthly",
      categoryIds: row.categoryIds || [],
      colour: row.colour || null,
      pinned: Boolean(row.pinned),
      isIncome: Boolean(row.isIncome),
    };
  }
  if (section === "goals") {
    return {
      id: row.id,
      name: row.name,
      targetAmount: Number(row.targetAmount) || 0,
      currentAmount: Number(row.currentBalance ?? row.currentAmount) || 0,
      currency: row.currency || "USD",
      targetDate: row.targetDate ? new Date(row.targetDate).toISOString().slice(0, 10) : null,
      colour: row.colour || null,
      notes: row.notes || null,
      pinned: Boolean(row.pinned),
    };
  }
  return { ...row, id: row.id };
}

// GET /api/budget/<section>
export async function GET(_req: NextRequest, { params }: Ctx) {
  const section = (await params).section;
  const auth = await getAuth();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  if (section === "subscriptions") {
    const rows = await prisma.subscription.findMany({
      where: { userId },
      orderBy: { nextRenewal: "asc" },
      take: 500,
    });
    return NextResponse.json(rows.map((r) => toDto("subscriptions", r)));
  }

  if (section === "scheduled") {
    const rows = await prisma.bill.findMany({
      where: { userId },
      orderBy: { dueDate: "asc" },
      take: 500,
    });
    return NextResponse.json(rows.map((r) => toDto("scheduled", r)));
  }

  if (section === "loans") {
    const rows = await prisma.loan.findMany({
      where: { userId },
      orderBy: { lender: "asc" },
      take: 500,
    });
    return NextResponse.json(rows.map((r) => toDto("loans", r)));
  }

  if (section === "budgets") {
    const rows = await prisma.budget.findMany({
      where: { userId },
      orderBy: [{ pinned: "desc" }, { name: "asc" }],
      take: 500,
    });
    return NextResponse.json(rows.map((r) => toDto("budgets", r)));
  }

  if (section === "goals") {
    const rows = await prisma.goal.findMany({
      where: { userId },
      orderBy: [{ pinned: "desc" }, { name: "asc" }],
      take: 500,
    });
    return NextResponse.json(rows.map((r) => toDto("goals", r)));
  }

  return bad("Unknown budget section", 404);
}

// POST /api/budget/<section>
export async function POST(req: NextRequest, { params }: Ctx) {
  const section = (await params).section;
  const auth = await getAuth();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request body");

  if (section === "subscriptions") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return bad("Name is required");
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 0) return bad("Valid positive amount is required");
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const billingCycle = ["monthly", "yearly", "quarterly", "weekly"].includes(body.billingCycle) ? body.billingCycle : "monthly";
    const nextRenewal = body.nextRenewal ? new Date(body.nextRenewal) : new Date();
    if (Number.isNaN(nextRenewal.getTime())) return bad("Valid next renewal date is required");
    const active = body.active === true || body.active === "true" || body.active === undefined;
    const notes = typeof body.notes === "string" ? body.notes.trim() : null;

    const row = await prisma.subscription.create({
      data: { userId, name, amount, currency, billingCycle, nextRenewal, active, notes },
    });
    await prisma.activityLog.create({
      data: { userId, module: "SUBSCRIPTIONS", action: "created", entityId: row.id, summary: `Added subscription ${row.name}` },
    });
    return NextResponse.json(toDto("subscriptions", row), { status: 201 });
  }

  if (section === "scheduled") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return bad("Name is required");
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 0) return bad("Valid positive amount is required");
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const dueDate = body.dueDate ? new Date(body.dueDate) : new Date();
    if (Number.isNaN(dueDate.getTime())) return bad("Valid due date is required");
    const recurring = body.recurring === true || body.recurring === "true";
    const paid = body.paid === true || body.paid === "true";
    const shared = body.shared === true || body.shared === "true";

    const row = await prisma.bill.create({
      data: { userId, name, amount, currency, dueDate, recurring, paid, shared },
    });
    await prisma.activityLog.create({
      data: { userId, module: "BILLS", action: "created", entityId: row.id, summary: `Added scheduled bill ${row.name}` },
    });
    return NextResponse.json(toDto("scheduled", row), { status: 201 });
  }

  if (section === "loans") {
    const lender = typeof body.lender === "string" ? body.lender.trim() : (body.name || "Loan");
    const currentBalance = Number(body.currentBalance ?? body.amount);
    if (!Number.isFinite(currentBalance) || currentBalance < 0) return bad("Valid positive balance is required");
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const loanType = typeof body.loanType === "string" ? body.loanType : (body.direction === "RECEIVABLE" ? "lent" : "borrowed");
    const notes = typeof body.notes === "string" ? body.notes.trim() : null;

    const row = await prisma.loan.create({
      data: { userId, lender, loanType, currency, currentBalance, originalAmount: currentBalance, notes },
    });
    await prisma.activityLog.create({
      data: { userId, module: "BANKING", action: "created", entityId: row.id, summary: `Added loan ${row.lender}` },
    });
    return NextResponse.json(toDto("loans", row), { status: 201 });
  }

  if (section === "budgets") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return bad("Name is required");
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return bad("Valid positive amount is required");
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const period = typeof body.period === "string" ? body.period : "monthly";
    const categoryIds = Array.isArray(body.categoryIds) ? body.categoryIds.filter((c: unknown) => typeof c === "string") : [];
    const colour = typeof body.colour === "string" ? body.colour : null;
    const pinned = Boolean(body.pinned);
    const isIncome = Boolean(body.isIncome);

    const row = await prisma.budget.create({
      data: { userId, name, amount, currency, period, categoryIds, colour, pinned, isIncome },
    });
    return NextResponse.json(toDto("budgets", row), { status: 201 });
  }

  if (section === "goals") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return bad("Name is required");
    const targetAmount = Number(body.targetAmount);
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) return bad("Valid positive target amount is required");
    const currentBalance = Number(body.currentAmount ?? body.currentBalance) || 0;
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const targetDate = body.targetDate ? new Date(body.targetDate) : null;
    const colour = typeof body.colour === "string" ? body.colour : "#5b6b7f";
    const notes = typeof body.notes === "string" ? body.notes.trim() : null;
    const pinned = Boolean(body.pinned);

    const row = await prisma.goal.create({
      data: { userId, name, targetAmount, currentBalance, currency, targetDate, colour, notes, pinned },
    });
    return NextResponse.json(toDto("goals", row), { status: 201 });
  }

  return bad("Unknown budget section", 404);
}

// PATCH /api/budget/<section>
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const section = (await params).section;
  const auth = await getAuth();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");

  if (section === "subscriptions") {
    const existing = await prisma.subscription.findFirst({ where: { id: body.id, userId } });
    if (!existing) return bad("Subscription not found", 404);

    const data: Record<string, any> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount < 0) return bad("Valid positive amount is required");
      data.amount = amount;
    }
    if (typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase())) data.currency = body.currency.toUpperCase();
    if (["monthly", "yearly", "quarterly", "weekly"].includes(body.billingCycle)) data.billingCycle = body.billingCycle;
    if (body.nextRenewal) {
      const d = new Date(body.nextRenewal);
      if (Number.isNaN(d.getTime())) return bad("Invalid date");
      data.nextRenewal = d;
    }
    if (body.active !== undefined) data.active = body.active === true || body.active === "true";
    if (body.notes !== undefined) data.notes = typeof body.notes === "string" ? body.notes.trim() : null;

    const row = await prisma.subscription.update({ where: { id: existing.id }, data });
    await prisma.activityLog.create({
      data: { userId, module: "SUBSCRIPTIONS", action: "updated", entityId: row.id, summary: `Updated subscription ${row.name}` },
    });
    return NextResponse.json(toDto("subscriptions", row));
  }

  if (section === "scheduled") {
    const existing = await prisma.bill.findFirst({ where: { id: body.id, userId } });
    if (!existing) return bad("Scheduled bill not found", 404);

    const data: Record<string, any> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount < 0) return bad("Valid positive amount is required");
      data.amount = amount;
    }
    if (typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase())) data.currency = body.currency.toUpperCase();
    if (body.dueDate) {
      const d = new Date(body.dueDate);
      if (Number.isNaN(d.getTime())) return bad("Invalid date");
      data.dueDate = d;
    }
    if (body.recurring !== undefined) data.recurring = body.recurring === true || body.recurring === "true";
    if (body.paid !== undefined) data.paid = body.paid === true || body.paid === "true";
    if (body.shared !== undefined) data.shared = body.shared === true || body.shared === "true";

    const row = await prisma.bill.update({ where: { id: existing.id }, data });
    await prisma.activityLog.create({
      data: { userId, module: "BILLS", action: "updated", entityId: row.id, summary: `Updated scheduled bill ${row.name}` },
    });
    return NextResponse.json(toDto("scheduled", row));
  }

  if (section === "loans") {
    const existing = await prisma.loan.findFirst({ where: { id: body.id, userId } });
    if (!existing) return bad("Loan not found", 404);
    const data: Record<string, any> = {};
    if (body.lender !== undefined) data.lender = String(body.lender).trim();
    if (body.currentBalance !== undefined) data.currentBalance = Number(body.currentBalance);
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.loanType !== undefined) data.loanType = body.loanType;

    const row = await prisma.loan.update({ where: { id: existing.id }, data });
    return NextResponse.json(toDto("loans", row));
  }

  if (section === "budgets") {
    const existing = await prisma.budget.findFirst({ where: { id: body.id, userId } });
    if (!existing) return bad("Budget not found", 404);
    const data: Record<string, any> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return bad("Valid positive amount is required");
      data.amount = amount;
    }
    if (typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase())) data.currency = body.currency.toUpperCase();
    if (typeof body.period === "string") data.period = body.period;
    if (Array.isArray(body.categoryIds)) data.categoryIds = body.categoryIds;
    if (body.colour !== undefined) data.colour = body.colour;
    if (body.pinned !== undefined) data.pinned = Boolean(body.pinned);
    if (body.isIncome !== undefined) data.isIncome = Boolean(body.isIncome);

    const row = await prisma.budget.update({ where: { id: existing.id }, data });
    return NextResponse.json(toDto("budgets", row));
  }

  if (section === "goals") {
    const existing = await prisma.goal.findFirst({ where: { id: body.id, userId } });
    if (!existing) return bad("Goal not found", 404);
    const data: Record<string, any> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.targetAmount !== undefined) {
      const targetAmount = Number(body.targetAmount);
      if (!Number.isFinite(targetAmount) || targetAmount <= 0) return bad("Valid positive target amount is required");
      data.targetAmount = targetAmount;
    }
    if (body.currentAmount !== undefined || body.currentBalance !== undefined) {
      data.currentBalance = Number(body.currentAmount ?? body.currentBalance) || 0;
    }
    if (typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase())) data.currency = body.currency.toUpperCase();
    if (body.targetDate !== undefined) data.targetDate = body.targetDate ? new Date(body.targetDate) : null;
    if (body.colour !== undefined) data.colour = body.colour;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.pinned !== undefined) data.pinned = Boolean(body.pinned);

    const row = await prisma.goal.update({ where: { id: existing.id }, data });
    return NextResponse.json(toDto("goals", row));
  }

  return bad("Unknown budget section", 404);
}

// DELETE /api/budget/<section>?id=...
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const section = (await params).section;
  const auth = await getAuth();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  if (section === "subscriptions") {
    const existing = await prisma.subscription.findFirst({ where: { id, userId } });
    if (!existing) return bad("Subscription not found", 404);
    await prisma.subscription.delete({ where: { id } });
    await prisma.activityLog.create({
      data: { userId, module: "SUBSCRIPTIONS", action: "deleted", entityId: id, summary: `Deleted subscription ${existing.name}` },
    });
    return NextResponse.json({ ok: true });
  }

  if (section === "scheduled") {
    const existing = await prisma.bill.findFirst({ where: { id, userId } });
    if (!existing) return bad("Scheduled bill not found", 404);
    await prisma.bill.delete({ where: { id } });
    await prisma.activityLog.create({
      data: { userId, module: "BILLS", action: "deleted", entityId: id, summary: `Deleted scheduled bill ${existing.name}` },
    });
    return NextResponse.json({ ok: true });
  }

  if (section === "loans") {
    const existing = await prisma.loan.findFirst({ where: { id, userId } });
    if (!existing) return bad("Loan not found", 404);
    await prisma.loan.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  if (section === "budgets") {
    const existing = await prisma.budget.findFirst({ where: { id, userId } });
    if (!existing) return bad("Budget not found", 404);
    await prisma.budget.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  if (section === "goals") {
    const existing = await prisma.goal.findFirst({ where: { id, userId } });
    if (!existing) return bad("Goal not found", 404);
    await prisma.goal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown budget section", 404);
}
