import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/Sidebar";
import { IconProvider } from "@/components/icons/IconProvider";
import { CommandPalette } from "@/components/palette/CommandPalette";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const userId = (session.user as any).id;
  const role = (session.user as any).role as "ADMIN" | "USER";

  // Only a non-admin needs permissions; admins' Sidebar ignores this entirely
  let allowedModules: string[] = [];
  if (role === "USER") {
    const perms = await prisma.modulePermission.findMany({
      where: { userId, access: { in: ["READ", "READ_WRITE"] } },
    });
    allowedModules = perms.map((p) => p.module.toLowerCase());
  }

  const { iconTheme } = (await prisma.user.findUnique({ where: { id: userId }, select: { iconTheme: true } })) ?? { iconTheme: "default" };

  return (
    <IconProvider initialTheme={iconTheme}>
      <div className="flex">
        <Sidebar role={role} allowedModules={allowedModules as any} userName={session.user.name} />
        <main className="flex-1 overflow-y-auto">{children}</main>
        <CommandPalette />
      </div>
    </IconProvider>
  );
}
