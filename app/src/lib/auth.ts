import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { tooManyAttempts } from "@/lib/admins";

// Two accounts, both ADMIN: Administrator and Admin_Backup. No public registration.
// SIGNUPS_ALLOWED is off everywhere - no public registration anywhere in this app.
// Session cookies are Secure (__Secure- prefix) whenever NEXTAUTH_URL is https, NextAuth's default.

// Login rate limit, since the site is on the public internet: after 5 failed sign-ins for one email, or 20 from one
// IP address, within 15 minutes, sign-in is refused until the window passes. Failures are rows in login_attempts
// (the daily cron drops old ones); a successful sign-in clears that email's.
const WINDOW_MS = 15 * 60_000;

// Vercel puts the caller's address first in x-forwarded-for.
const clientIp = (headers: Record<string, unknown> | undefined) => String(headers?.["x-forwarded-for"] ?? headers?.["x-real-ip"] ?? "").split(",")[0].trim() || null;

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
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
        const since = new Date(Date.now() - WINDOW_MS);
        const [byEmail, byIp] = await Promise.all([
          prisma.loginAttempt.count({ where: { email, createdAt: { gte: since } } }),
          ip ? prisma.loginAttempt.count({ where: { ip, createdAt: { gte: since } } }) : 0,
        ]);
        if (tooManyAttempts(byEmail, byIp)) throw new Error("Too many sign-in attempts. Wait 15 minutes and try again.");

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        const valid = !!user && (await bcrypt.compare(credentials.password, user.passwordHash));
        if (!user || !valid) {
          await prisma.loginAttempt.create({ data: { email, ip } });
          return null;
        }
        await prisma.loginAttempt.deleteMany({ where: { email } });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role, // always "ADMIN" (two admin accounts) - carried into the session
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
  },
};

// The app has exactly two accounts, both full admins (Administrator and Admin_Backup); there are no
// per-module permissions. Every API route and page checks for a signed-in admin with this.
export function isAdmin(role: unknown): role is "ADMIN" {
  return role === "ADMIN";
}

// Whose records an account works on. Admin_Backup shares Administrator's data (User.dataOwnerId); any other
// account owns its own. Use this for data queries only: access checks (isAdmin) and per-account
// things (profile, password, preferences) keep the signed-in account's own id.
export async function dataOwnerOf(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { dataOwnerId: true } });
  return user?.dataOwnerId ?? userId;
}
