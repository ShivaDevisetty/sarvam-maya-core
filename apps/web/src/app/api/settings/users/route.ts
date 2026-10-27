import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { leavesAnAdmin } from "@/lib/admins";

export const runtime = "nodejs";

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
            sessions: true,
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
        activeSessions: u._count.sessions,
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
 * Updates account status (deactivate/activate) or role.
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

    const { userId, isActive, role } = body as {
      userId: string;
      isActive?: boolean;
      role?: "ADMIN" | "MEMBER";
    };

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Safety guard: ensure at least one active admin remains
    if (targetUser.role === "ADMIN" && (isActive === false || role === "MEMBER")) {
      const activeAdminCount = await prisma.user.count({
        where: { role: "ADMIN", isActive: true },
      });
      if (!leavesAnAdmin(activeAdminCount, 1)) {
        return NextResponse.json(
          { error: "Cannot deactivate or demote the last remaining active Administrator." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof isActive === "boolean" ? { isActive } : {}),
        ...(role === "ADMIN" || role === "MEMBER" ? { role } : {}),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    // If deactivated, revoke all active sessions immediately
    if (isActive === false) {
      await prisma.session.deleteMany({ where: { userId } });
    }

    return NextResponse.json({ success: true, user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/settings/users
 * Invalidates all active sessions for a user.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const admin = session?.user as { id: string; role: string } | undefined;
  if (!admin || !isAdmin(admin.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const userId = req.nextUrl.searchParams.get("userId");
    if (!userId) {
      return NextResponse.json({ error: "userId parameter is required" }, { status: 400 });
    }

    const deleted = await prisma.session.deleteMany({
      where: { userId },
    });

    return NextResponse.json({
      success: true,
      message: `Invalidated ${deleted.count} active session(s) for user.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to revoke sessions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

