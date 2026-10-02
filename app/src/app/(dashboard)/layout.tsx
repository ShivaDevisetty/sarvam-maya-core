import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/Sidebar";
import { IconProvider } from "@/components/icons/IconProvider";
import { MotionProvider } from "@/components/MotionProvider";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { paletteBootScript } from "@/theme/applyPalette";
import { PaletteSync } from "@/theme/PaletteSync";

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

  // Name and photo come from the database, not the sign-in token, so a change in Settings shows straight away.
  const { iconTheme, palette, theme, accentColor, name, profilePhotoUrl, brandPhotoUrl, buddyOutfit } = (await prisma.user.findUnique({ where: { id: userId }, select: { iconTheme: true, palette: true, theme: true, accentColor: true, name: true, profilePhotoUrl: true, brandPhotoUrl: true, buddyOutfit: true } })) ?? { iconTheme: "default", palette: "cyprus-sand", theme: "system", accentColor: null, name: session.user.name ?? null, profilePhotoUrl: null, brandPhotoUrl: null, buddyOutfit: null };

  return (
    <IconProvider initialTheme={iconTheme}>
      <MotionProvider>
        {/* Paint this account's saved palette before the sidebar renders (another laptop's cache may differ). */}
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript({ palette, theme, accent: accentColor }) }} />
        <PaletteSync palette={palette} theme={theme} accent={accentColor} />
        <div className="flex">
          <Sidebar role={role} allowedModules={allowedModules as any} userName={name} avatarUrl={profilePhotoUrl} brandUrl={brandPhotoUrl} buddyOutfit={buddyOutfit} />
          <main className="flex-1 overflow-y-auto">{children}</main>
          <CommandPalette />
        </div>
      </MotionProvider>
    </IconProvider>
  );
}
