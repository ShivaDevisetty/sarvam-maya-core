import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

const prisma = new PrismaClient();

// Only Admin can create User1's account (see /admin/users route, to be built).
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
// Admin always passes; User1 is checked against modulePermission.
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
