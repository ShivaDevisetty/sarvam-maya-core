import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDashboardPrefs } from "@/lib/preferences";
import { DASHBOARD_DEFAULTS } from "@/components/mood/prefs";
import { MoodDashboard } from "@/components/mood/MoodDashboard";

// The Dashboard is the "Mood worlds" view (docs/reference/mood-worlds.html). Auth is enforced by the
// (dashboard) layout. Preferences are read here so the first render already uses the saved mood and settings.
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const prefs = userId ? await getDashboardPrefs(userId) : DASHBOARD_DEFAULTS;
  return <MoodDashboard initialPrefs={prefs} />;
}
