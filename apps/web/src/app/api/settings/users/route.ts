import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit, leavesAnAdmin } from "@/lib/audit";
import { deleteUserUploads } from "@/lib/storage";
import { StorageUnavailable } from "@/lib/storage/backends";
import { driveAccessRevoked } from "@/lib/storage/driveRevoked";
import { ownPasswordCheck } from "@/lib/storage/guard";
import { purge } from "@/lib/storage/trash";

export const runtime = "nodejs";
export const maxDuration = 300; // deleting an account removes its files one at a time

/**
 * GET /api/settings/users
 * Admin-only view to monitor all active users, roles, account statuses, and soft quota consumption.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            expenseTransactions: true,
            bodyMeasurements: true,
            dexaScans: true,
            healthDocuments: true,
            vaultItems: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const userList = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      joinedAt: u.createdAt.toISOString(),
      stats: {
        expenses: u._count.expenseTransactions,
        healthLogs: u._count.bodyMeasurements + u._count.dexaScans + u._count.healthDocuments,
        vaultItems: u._count.vaultItems,
      },
    }));

    return NextResponse.json({ users: userList });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/settings/users
 * Deactivates or activates an account, or signs it out on every device (revokeSessions). Roles never change: the
 * app has one admin.
 */
export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const admin = session?.user as { id: string; role: string } | undefined;
  if (!admin || !isAdmin(admin.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const { userId, isActive, revokeSessions } = body as {
      userId: string;
      isActive?: boolean;
      revokeSessions?: boolean;
    };

    if ("role" in body) {
      return NextResponse.json({ error: "The app has one Administrator, so roles can't be changed." }, { status: 403 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Safety guard: ensure at least one active admin remains
    if (targetUser.role === "ADMIN" && isActive === false) {
      const activeAdminCount = await prisma.user.count({
        where: { role: "ADMIN", isActive: true },
      });
      if (!leavesAnAdmin(activeAdminCount, 1)) {
        return NextResponse.json(
          { error: "Cannot deactivate the last remaining active Administrator." },
          { status: 400 }
        );
      }
    }

    // Raising sessionVersion ends every cookie this account holds (lib/auth.ts).
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof isActive === "boolean" ? { isActive } : {}),
        ...(isActive === false || revokeSessions === true ? { sessionVersion: { increment: 1 } } : {}),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/settings/users { userId, password, confirm }
 * Frees a place for good: a deactivated member's files, records and account. Needs the admin's own password and the
 * member's name typed exactly.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const admin = session?.user as { id: string; role: string } | undefined;
  if (!admin || !isAdmin(admin.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    const own = await ownPasswordCheck(admin.id, body.password);
    if (own === "locked") return NextResponse.json({ error: "Too many wrong passwords. Wait 15 minutes and try again." }, { status: 429 });
    if (own === "wrong") return NextResponse.json({ error: "That isn't your password." }, { status: 403 });

    const target = await prisma.user.findUnique({
      where: { id: body.userId },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.role === "ADMIN") {
      return NextResponse.json({ error: "The Administrator can't be deleted." }, { status: 400 });
    }
    if (target.isActive) {
      return NextResponse.json({ error: "Deactivate this account before deleting it." }, { status: 400 });
    }
    if (body.confirm !== target.name) {
      return NextResponse.json({ error: "Type the member's name exactly to confirm." }, { status: 400 });
    }

    // File bytes live outside the database, so they go first; deleting the account then cascades through its records.
    // A member who disconnected their own Drive, or revoked this app's access at Google, keeps those files there
    // (ADR 0011): only the records go.
    const files = await prisma.fileRecord.findMany({ where: { userId: target.id } });
    for (const file of files) await purge(file).catch((e) => { if (!(e instanceof StorageUnavailable) && !driveAccessRevoked(e)) throw e; });
    await deleteUserUploads(target.id);
    await prisma.user.delete({ where: { id: target.id } });
    await audit(admin.id, "accounts", "user.delete", target.email, { files: files.length });

    return NextResponse.json({ success: true, message: `${target.name} and all their data were deleted.` });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete account";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

