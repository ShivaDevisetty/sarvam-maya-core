import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { CAPACITY_ERROR, MAX_USERS } from "@/lib/invitesCore";

export const runtime = "nodejs";

/**
 * POST /api/auth/register
 * Invite-only user onboarding. Public registration without a valid token is strictly forbidden.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const { inviteToken, name, email, password } = body as {
      inviteToken?: string;
      name?: string;
      email?: string;
      password?: string;
    };

    if (!inviteToken || typeof inviteToken !== "string" || !inviteToken.trim()) {
      return NextResponse.json(
        { error: "An invite token is strictly required. Public registration is prohibited." },
        { status: 403 }
      );
    }

    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPassword = password || "";

    if (!cleanName || cleanName.length < 2) {
      return NextResponse.json({ error: "Please provide a valid full name (at least 2 characters)." }, { status: 400 });
    }

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
    }

    if (!cleanPassword || cleanPassword.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters long." }, { status: 400 });
    }

    // 1. Verify invite token
    const tokenRecord = await prisma.inviteToken.findUnique({
      where: { token: inviteToken.trim() },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: "Invalid invite token. Please request an invite link from an administrator." },
        { status: 400 }
      );
    }

    if (tokenRecord.usedAt) {
      return NextResponse.json(
        { error: "This 1-time invite token has already been claimed." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(tokenRecord.expiresAt)) {
      return NextResponse.json(
        { error: "This invite token has expired. Please ask an administrator for a fresh invite link." },
        { status: 400 }
      );
    }

    // 2. Check existing user
    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email address already exists. Please log in." },
        { status: 409 }
      );
    }

    // 3. Hash password and create isolated user
    const passwordHash = await bcrypt.hash(cleanPassword, 12);

    // 4. Claim the token and create the user together: a second use of the token claims nothing. The lock makes
    // anything that takes a place wait its turn, so two sign-ups can't both take the last one.
    const newUser = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(15)`;
      if ((await tx.user.count()) >= MAX_USERS) return "full" as const;
      const claimed = await tx.inviteToken.updateMany({
        where: { id: tokenRecord.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count === 0) return null;
      return tx.user.create({
        data: {
          name: cleanName,
          email: cleanEmail,
          passwordHash,
          role: "MEMBER", // The app has one admin, the seeded account
          createdById: tokenRecord.createdById,
          isActive: true,
        },
      });
    });

    if (newUser === "full") {
      return NextResponse.json({ error: CAPACITY_ERROR }, { status: 403 });
    }

    if (!newUser) {
      return NextResponse.json(
        { error: "This 1-time invite token has already been claimed." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Welcome, ${newUser.name}! Your account has been provisioned. You can now log in.`,
        userId: newUser.id,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("Registration failed", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}

