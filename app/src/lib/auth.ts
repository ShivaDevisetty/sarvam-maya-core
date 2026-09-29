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
          role: user.role, // "ADMIN" | "USER" - carried into the session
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

// Helper used across API routes / server components to check access.
// ADMIN always passes (both current accounts). A USER role would be checked against modulePermission.
export async function canAccessModule(
  userId: string,
  role: "ADMIN" | "USER",
  moduleName: string,
  needsWrite = false
) {
  if (role === "ADMIN") return true;

  const permission = await prisma.modulePermission.findUnique({
    where: { userId_module: { userId, module: moduleName as any } },
  });

  if (!permission) return false;
  if (needsWrite) return permission.access === "READ_WRITE";
  return permission.access === "READ" || permission.access === "READ_WRITE";
}

// Whose records an account works on. Admin_Backup shares Administrator's data (User.dataOwnerId); any other
// account owns its own. Use this for data queries only: access checks (canAccessModule) and per-account
// things (profile, password, preferences) keep the signed-in account's own id.
export async function dataOwnerOf(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { dataOwnerId: true } });
  return user?.dataOwnerId ?? userId;
}
