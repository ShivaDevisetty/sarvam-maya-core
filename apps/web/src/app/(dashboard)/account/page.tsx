import { getServerSession } from "next-auth";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { PersonalStorageCard } from "@/components/storage/PersonalStorageCard";
import { InstallAppCard } from "@/components/InstallPrompt";
import { PageHeader } from "@/components/ui/PageHeader";
import { MemberProfile } from "@/components/settings/MemberProfile";
import { SettingsPanel } from "@/components/settings/MacControls";
import { ContactPanel } from "@/components/settings/ContactPanel";
import { AboutPanel } from "@/components/settings/AboutPanel";
import { HelpGuides, MembershipPanel, PlannedPanel } from "@/components/settings/InfoPanels";
import { authOptions, type UserRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AccountMenu } from "@/components/mobile/AccountMenu";

// A member's own account. Settings is the admin's; the admin has this card under Settings › Security. On phones the
// avatar at the top right of every page opens this page, which starts with the profile and grouped rows (AccountMenu).
export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role: UserRole; name?: string | null; email?: string | null } | undefined;
  const role = user?.role ?? "MEMBER"; // the layout has already turned away anyone signed out
  const id = (session?.user as { id?: string } | undefined)?.id;
  // Name and photo from the database, like the layout, so a change in Settings shows here at once.
  const me = id ? await prisma.user.findUnique({ where: { id }, select: { name: true, email: true, profilePhotoUrl: true, nickname: true, country: true, timezone: true, currency: true, dateFormat: true, timeFormat: true, theme: true, accentColor: true } }) : null;
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title="Account" />
      <AccountMenu role={role === "ADMIN" ? "ADMIN" : "MEMBER"} name={me?.name ?? user?.name ?? null} email={me?.email ?? user?.email ?? null} avatarUrl={me?.profilePhotoUrl ?? null} />
      <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        {role === "MEMBER" && me && <div className="mb-6"><MemberProfile profile={me} /></div>}
        <SettingsPanel title="Your account">
          <div id="account-password" className="scroll-mt-20"><ChangePasswordCard role={role} /></div>
          <div id="account-storage" className="scroll-mt-20"><PersonalStorageCard /></div>
          <InstallAppCard />
        </SettingsPanel>
        {/* A member has no Settings: what the admin has in Settings › More and may be a member's is here. Contact opens a
            support ticket, answered in Support. */}
        {role === "MEMBER" && (
          <>
            <div id="account-help" className="mt-6 scroll-mt-20">
              <SettingsPanel title="Help & Support">
                <div className="px-5 pt-4 sm:px-10"><ContactPanel name={user?.name ?? ""} email={user?.email ?? ""} /></div>
                <HelpGuides admin={false} />
              </SettingsPanel>
            </div>
            <div id="account-membership" className="mt-6 scroll-mt-20"><SettingsPanel title="Membership"><MembershipPanel /></SettingsPanel></div>
            <div id="account-planned" className="mt-6 scroll-mt-20"><SettingsPanel title="Planned Features"><PlannedPanel /></SettingsPanel></div>
            <div id="account-about" className="mt-6 scroll-mt-20">
              <SettingsPanel title="About & Legal"><div className="px-5 pt-4 sm:px-10"><AboutPanel /></div></SettingsPanel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
