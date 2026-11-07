import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { LOGIN_WINDOW_MS, signInLocked } from "@/lib/admins";
import { trustedDevice } from "@/lib/trustedDevice";

// One ADMIN, the seeded account, and up to 14 invited MEMBERs (lib/invitesCore.ts). No public registration.
// SIGNUPS_ALLOWED is off everywhere - no public registration anywhere in this app.
// Session cookies are Secure (__Secure- prefix) whenever NEXTAUTH_URL is https, NextAuth's default.

// Login rate limit, since the site is on the public internet: after 5 failed sign-ins for one email, or 20 from one
// IP address, within 15 minutes, sign-in is refused until the window passes. A browser that signed in to that account
// before (lib/trustedDevice.ts) isn't held by the per-email lock, so failing on purpose can't keep the owner out.
// Failures are rows in login_attempts (the daily cron drops old ones); a successful sign-in clears that email's.

// Vercel puts the caller's address first in x-forwarded-for.
const clientIp = (headers: Record<string, unknown> | undefined) => String(headers?.["x-forwarded-for"] ?? headers?.["x-real-ip"] ?? "").split(",")[0].trim() || null;

// Compared when the email has no account, so a wrong email takes as long as a wrong password. A cost-12 hash (like
// every account's) of random bytes nobody kept: no password matches it.
const NO_ACCOUNT_HASH = "$2a$12$m/zGrOqNJ4EyyCyov1AB4eVDV7RgUvR5G9yL61sHFbXCtq4Miu12W";

export const authOptions: NextAuthOptions = {
  // Each device keeps its own signed cookie, so a sign-in on one never ends another. components/SessionKeepAlive.tsx
  // slides the 30 days forward; every request re-reads the account in the jwt callback below.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email.trim().toLowerCase();
        const ip = clientIp(req?.headers);
        const since = new Date(Date.now() - LOGIN_WINDOW_MS);
        const [byEmail, byIp] = await Promise.all([
          prisma.loginAttempt.count({ where: { email, createdAt: { gte: since } } }),
          ip ? prisma.loginAttempt.count({ where: { ip, createdAt: { gte: since } } }) : 0,
        ]);
        // Accounts are stored lower-cased (register, seed), so look up the cleaned email: a phone that capitalises the
        // first letter, or a stray space, must not turn the right password into "Invalid email or password".
        const user = await prisma.user.findUnique({ where: { email } });
        const trusted = !!user && trustedDevice(String(req?.headers?.cookie ?? ""), user, process.env.NEXTAUTH_SECRET);
        if (signInLocked(byEmail, byIp, trusted)) throw new Error("Too many sign-in attempts. Wait 15 minutes and try again.");
        const valid = (await bcrypt.compare(credentials.password, user?.passwordHash ?? NO_ACCOUNT_HASH)) && !!user;
        if (!user || !valid) {
          await prisma.loginAttempt.create({ data: { email, ip } });
          return null;
        }

        if (user.isActive === false) {
          throw new Error("Your account has been deactivated. Please contact an administrator.");
        }

        await prisma.loginAttempt.deleteMany({ where: { email } });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role, // "ADMIN" | "MEMBER"
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
        token.sessionVersion = (user as any).sessionVersion;
        return token;
      }
      if (!token.id) return token;
      // A cookie outlives what the admin does to the account, so its role and standing come from the database. Tokens
      // from before sessionVersion count as 0. If this read fails the cookie stands: NextAuth deletes the cookie of a
      // session that throws, and a moment of Neon trouble mustn't sign anyone out.
      try {
        const account = await prisma.user.findUnique({ where: { id: token.id as string }, select: { role: true, isActive: true, sessionVersion: true } });
        if (!account?.isActive || account.sessionVersion !== ((token.sessionVersion as number | undefined) ?? 0)) {
          delete token.id;
          delete token.role;
        } else {
          token.role = account.role;
        }
      } catch (error) {
        console.error("Couldn't re-read the signed-in account", error);
      }
      return token;
    },
    async session({ session, token }) {
      // No account behind the cookie: drop the user, so every `session?.user` check refuses it.
      if (!token.id) return { expires: session.expires };
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
  },
};

// Multi-tenant roles: full ADMIN or independent tenant MEMBER.
export type UserRole = "ADMIN" | "MEMBER";

export function isAdmin(role: unknown): role is "ADMIN" {
  return role === "ADMIN";
}

export function isMember(role: unknown): role is "MEMBER" {
  return role === "MEMBER";
}

export function isAuthorizedUser(role: unknown): boolean {
  return role === "ADMIN" || role === "MEMBER";
}

// Whose records an account works on: User.dataOwnerId when set, otherwise its own. Every account owns its own today.
// Use this for data queries only: access checks (isAdmin) and per-account things (profile, password, preferences) keep
// the signed-in account's own id.
export async function dataOwnerOf(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { dataOwnerId: true } });
  return user?.dataOwnerId ?? userId;
}
