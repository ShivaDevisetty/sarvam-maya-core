import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import crypto from "crypto";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasInviteSlot, NO_INVITE_SLOTS_ERROR } from "@/lib/invitesCore";

export const runtime = "nodejs";

/**
 * GET /api/settings/users/invites
 * Lists all active (unclaimed, unexpired) invite tokens.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const invites = await prisma.inviteToken.findMany({
      where: {
        usedAt: null,
        expiresAt: { gte: new Date() },
      },
      include: {
        createdBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      invites: invites.map((inv) => ({
        id: inv.id,
        token: inv.token,
        role: inv.role,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
        createdBy: inv.createdBy.name || inv.createdBy.email,
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load invites";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * POST /api/settings/users/invites
 * Generates a cryptographically random 1-time invite token for member onboarding, while a place is free.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (body?.role === "ADMIN") {
      return NextResponse.json({ error: "The app has one Administrator. Invites are for members only." }, { status: 403 });
    }
    const expiresInHours = Math.max(1, Math.min(720, Number(body?.expiresInHours) || 168)); // default 7 days (168h)

    // Generate high-entropy 48-char hex token
    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000);

    // The same lock as sign-up: a place can't be promised twice.
    const record = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(15)`;
      const [users, pendingInvites] = await Promise.all([
        tx.user.count(),
        tx.inviteToken.count({ where: { usedAt: null, expiresAt: { gte: new Date() } } }),
      ]);
      if (!hasInviteSlot(users, pendingInvites)) return null;
      return tx.inviteToken.create({
        data: {
          token,
          role: "MEMBER",
          expiresAt,
          createdById: user.id,
        },
      });
    });

    if (!record) {
      return NextResponse.json({ error: NO_INVITE_SLOTS_ERROR }, { status: 403 });
    }

    // Derive base URL from request origin
    const origin = req.nextUrl.origin || "https://sarvam-maya-core.vercel.app";
    const inviteUrl = `${origin}/register?invite=${token}`;

    return NextResponse.json({
      success: true,
      invite: {
        id: record.id,
        token: record.token,
        role: record.role,
        expiresAt: record.expiresAt.toISOString(),
        inviteUrl,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate invite";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/settings/users/invites?id=<id>
 * Revokes an unused invite token.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Invite ID is required" }, { status: 400 });
    }

    await prisma.inviteToken.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Invite token revoked." });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to revoke invite";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

