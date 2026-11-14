import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shelfOf } from "@/lib/fileKinds";
import { getDashboardPrefs, getHomeLayout } from "@/lib/preferences";
import { defaultHome } from "@/lib/homeLayout";
import { DASHBOARD_DEFAULTS, videoTitle, type HomeVideo } from "@/components/mood/prefs";
import { MoodDashboard } from "@/components/mood/MoodDashboard";
import { HomeBento } from "@/components/home/HomeBento";

// Home: this account's widgets (components/home/HomeBento.tsx, ADR 0018), rendered in its saved layout. /dashboard?video=1 plays one of the user's Files › Videos
// full screen, as Home used to. Auth is enforced by the (dashboard) layout; members get Home with the widgets their data
// allows (lib/homeLayout.ts).
// Files are admin-only (like /api/files), so other roles get no videos; hidden and trashed files are left out.
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ video?: string }> }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string; name?: string | null } | undefined;
  const role = String(user?.role ?? "MEMBER");
  if ((await searchParams).video !== "1") return <HomeBento name={user?.name || "Welcome"} role={role} initialLayout={user?.id ? (await getHomeLayout(user.id, role)).widgets : defaultHome(role)} />;
  if (!user?.id) return <MoodDashboard initialPrefs={DASHBOARD_DEFAULTS} videos={[]} />;

  const [prefs, files] = await Promise.all([
    getDashboardPrefs(user.id),
    isAdmin(user.role)
      ? prisma.fileRecord.findMany({
          where: { userId: await dataOwnerOf(user.id), deletedAt: null, hidden: false },
          orderBy: { createdAt: "desc" },
          select: { id: true, fileName: true, mimeType: true, category: true, providerPath: true },
        })
      : [],
  ]);
  const videos: HomeVideo[] = files.filter((f) => shelfOf(f) === "VIDEO").map((f) => ({ id: f.id, title: videoTitle(f.fileName) }));
  return <MoodDashboard initialPrefs={prefs} videos={videos} />;
}
