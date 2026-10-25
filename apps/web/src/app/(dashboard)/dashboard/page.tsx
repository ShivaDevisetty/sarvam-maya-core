import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shelfOf } from "@/lib/fileKinds";
import { getDashboardPrefs } from "@/lib/preferences";
import { DASHBOARD_DEFAULTS, videoTitle, type HomeVideo } from "@/components/mood/prefs";
import { MoodDashboard } from "@/components/mood/MoodDashboard";

// The Home page plays one of the user's Files › Videos full screen. Auth is enforced by the (dashboard) layout.
// Preferences and the video list are read here so the first render already has them. Files are admin-only (like
// /api/files), so other roles get no videos; hidden and trashed files are left out.
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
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
