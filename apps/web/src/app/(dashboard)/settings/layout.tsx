import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, isAdmin } from "@/lib/auth";
import { MEMBER_HOME } from "@/lib/admins";

// Settings and everything under it are the admin's: a member is turned away before any of it reaches their browser.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!isAdmin((session?.user as { role?: string } | undefined)?.role)) redirect(MEMBER_HOME);
  return children;
}
