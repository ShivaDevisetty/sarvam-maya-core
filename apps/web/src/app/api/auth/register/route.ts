import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { CAPACITY_ERROR, MAX_INVITE_ATTEMPTS, MAX_USERS } from "@/lib/invitesCore";

export const runtime = "nodejs";

/**
 * POST /api/auth/register
 * Invite-only user onboarding. Public registration without a valid token is strictly forbidden.
 * The answer is the same whether or not the email already has an account, and the invite is used up either way, so an
 * invite can't be used to find out who has an account. Each invite allows MAX_INVITE_ATTEMPTS tries.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "That request couldn't be read. Try again." }, { status: 400 });
    }

    const { inviteToken, name, email, password } = body as {
      inviteToken?: string;
      name?: string;
      email?: string;
      password?: string;
    };

    if (!inviteToken || typeof inviteToken !== "string" || !inviteToken.trim()) {
      return NextResponse.json(
        { error: "You need an invite to join. Ask your admin for an invite link." },
        { status: 403 }
      );
    }

    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPassword = password || "";

    if (!cleanName || cleanName.length < 2) {
      return NextResponse.json({ error: "Enter your full name (at least 2 characters)." }, { status: 400 });
    }

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (!cleanPassword || cleanPassword.length < 8) {
      return NextResponse.json({ error: "Use at least 8 characters for your password." }, { status: 400 });
    }

    // 1. Verify invite token
    const tokenRecord = await prisma.inviteToken.findUnique({
      where: { token: inviteToken.trim() },
    });

    if (!tokenRecord) {
      return NextResponse.json(
        { error: "That invite isn't valid. Ask your admin for a new invite link." },
        { status: 400 }
      );
    }

    if (tokenRecord.usedAt) {
      return NextResponse.json(
        { error: "This invite has already been used. Ask your admin for a new invite link." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(tokenRecord.expiresAt)) {
      return NextResponse.json(
        { error: "This invite has expired. Ask your admin for a new invite link." },
        { status: 400 }
      );
    }

    // 2. Count this try; an invite that has had its tries is refused.
    const counted = await prisma.inviteToken.updateMany({
      where: { id: tokenRecord.id, usedAt: null, attempts: { lt: MAX_INVITE_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (counted.count === 0) {
      return NextResponse.json(
        { error: "This invite has had too many tries. Ask your admin for a new invite link." },
        { status: 429 }
      );
    }

    // 3. Hash password and create isolated user
    const passwordHash = await bcrypt.hash(cleanPassword, 12);

    // 4. Claim the token and create the user together: a second use of the token claims nothing. The lock makes
    // anything that takes a place wait its turn, so two sign-ups can't both take the last one. An email that already
    // has an account gets no new one, and the same answer as one that didn't.
    const newUser = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(15)`;
      if ((await tx.user.count()) >= MAX_USERS) return "full" as const;
      const claimed = await tx.inviteToken.updateMany({
        where: { id: tokenRecord.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count === 0) return null;
      if (await tx.user.findUnique({ where: { email: cleanEmail }, select: { id: true } })) return "exists" as const;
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
        { error: "This invite has already been used. Ask your admin for a new invite link." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, message: `Welcome, ${cleanName}! You can now sign in with your email and password.` },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("Registration failed", err);
    return NextResponse.json({ error: "Your account couldn't be created. Try again." }, { status: 500 });
  }
}

