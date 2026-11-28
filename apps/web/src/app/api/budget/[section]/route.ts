import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SECTIONS } from "@/lib/bankingSections";
import { toDto as toBankingDto } from "@/lib/bankingServer";
import { checkBudgetRecordQuota } from "@/lib/quotas";

type Ctx = { params: Promise<{ section: string }> };

const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

// Every account (members too, ADR 0019) works on its own subscriptions, scheduled bills and loans.
async function getAuth() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: bad("Unauthorized", 401) };
  const role = (session.user as any).role;
  if (!isAuthorizedUser(role)) return { error: bad("Forbidden", 403) };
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
      nextBillingDate: row.nextBillingDate ? new Date(row.nextBillingDate).toISOString().slice(0, 10) : "",
      autoRenew: row.autoRenew === false ? "false" : "true",
      active: row.active ? "true" : "false",
      notes: row.notes || "",
      cancelBy: row.cancelBy ? new Date(row.cancelBy).toISOString().slice(0, 10) : null,
      cancelUrl: row.cancelUrl || null,
      lastUsedAt: row.lastUsedAt ? new Date(row.lastUsedAt).toISOString().slice(0, 10) : null,
      usageNote: row.usageNote || null,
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

  return bad("Unknown budget section", 404);
}

// POST /api/budget/<section>
export async function POST(req: NextRequest, { params }: Ctx) {
  const section = (await params).section;
  const auth = await getAuth();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  if (section === "subscriptions" || section === "scheduled") {
    const quota = await checkBudgetRecordQuota(userId);
    if (!quota.allowed) return bad(quota.error, 403);
  }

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
    const cancelBy = body.cancelBy ? new Date(body.cancelBy) : null;
    if (cancelBy && Number.isNaN(cancelBy.getTime())) return bad("Invalid cancel-by date");
    // Like PATCH: a cancel link is http(s) or nothing (it renders as a link).
    if (body.cancelUrl && (typeof body.cancelUrl !== "string" || body.cancelUrl.length > 2000 || !/^https?:\/\//i.test(body.cancelUrl))) return bad("Cancellation URL must be an http or https link under 2,000 characters");
    const cancelUrl = body.cancelUrl ? (body.cancelUrl as string).trim() : null;
    const lastUsedAt = body.lastUsedAt ? new Date(body.lastUsedAt) : null;
    if (lastUsedAt && Number.isNaN(lastUsedAt.getTime())) return bad("Invalid usage date");
    const usageNote = body.usageNote === undefined ? null : typeof body.usageNote === "string" ? body.usageNote.trim().slice(0, 500) : null;

    const row = await prisma.subscription.create({
      data: { userId, name, amount, currency, billingCycle, nextRenewal, active, notes, cancelBy, cancelUrl, lastUsedAt, usageNote },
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
    if (body.cancelBy !== undefined) { const d = body.cancelBy ? new Date(body.cancelBy) : null; if (d && Number.isNaN(d.getTime())) return bad("Invalid cancel-by date"); data.cancelBy = d; }
    // An empty field (the form sends "") clears the link; anything else must be http(s), as it renders as a link.
    if (body.cancelUrl !== undefined) { if (body.cancelUrl !== null && body.cancelUrl !== "" && (typeof body.cancelUrl !== "string" || body.cancelUrl.length > 2000 || !/^https?:\/\//i.test(body.cancelUrl))) return bad("Cancellation URL must be an http or https link under 2,000 characters"); data.cancelUrl = body.cancelUrl ? body.cancelUrl.trim() : null; }
    if (body.lastUsedAt !== undefined) { const d = body.lastUsedAt ? new Date(body.lastUsedAt) : null; if (d && Number.isNaN(d.getTime())) return bad("Invalid usage date"); data.lastUsedAt = d; }
    if (body.usageNote !== undefined) data.usageNote = typeof body.usageNote === "string" ? body.usageNote.trim().slice(0, 500) : null;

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

  return bad("Unknown budget section", 404);
}
