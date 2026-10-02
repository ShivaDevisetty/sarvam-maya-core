import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";

// Two accounts, both ADMIN: Administrator and Admin_Backup. No public registration.
// SIGNUPS_ALLOWED is off everywhere - no public registration anywhere in this app.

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
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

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
  events: {
    // Signing out locks that admin's Password Vault (bw serve) too.
    async signOut({ token }) {
      const id = (token as { id?: string } | null)?.id;
      if (id) await (await import("@/lib/vault/session")).lockVault(id, "signout");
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
