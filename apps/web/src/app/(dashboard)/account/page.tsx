import Link from "next/link";
import { getServerSession } from "next-auth";
import { ArrowLeft } from "@/components/icons/lucide";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { PersonalStorageCard } from "@/components/storage/PersonalStorageCard";
import { InstallAppCard } from "@/components/InstallPrompt";
import { PageHeader } from "@/components/ui/PageHeader";
import { MemberProfile } from "@/components/settings/MemberProfile";
import { SettingsPanel } from "@/components/settings/MacControls";
import { SecurityPanel } from "@/components/settings/SecurityPanel";
import { ContactPanel } from "@/components/settings/ContactPanel";
import { AboutPanel } from "@/components/settings/AboutPanel";
import { HelpGuides, MembershipPanel, PlannedPanel } from "@/components/settings/InfoPanels";
import { authOptions, type UserRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AccountMenu } from "@/components/mobile/AccountMenu";
import { MEMBER_SECTIONS, type MemberSection } from "@/lib/accountSections";

const TITLES: Record<MemberSection, string> = {
  profile: "Edit profile", region: "Region & Formats", appearance: "Appearance", security: "Privacy & Security", storage: "Storage",
  help: "Help & Support", membership: "Membership", planned: "Planned Features", about: "About & Legal",
};

// A member's own account: a grouped list like Settings (AccountMenu), and each row its own page here
// (/account?section=..., the Telegram-style Settings of 2026-12-04), with a way back. An unknown section is the list.
// Settings is the admin's; the admin has this page's phone rows (AccountMenu) and the password card, as before.
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role: UserRole; name?: string | null; email?: string | null } | undefined;
  const role = user?.role ?? "MEMBER"; // the layout has already turned away anyone signed out
  const id = (session?.user as { id?: string } | undefined)?.id;
  // Name and photo from the database, like the layout, so a change shows here at once.
  const me = id ? await prisma.user.findUnique({ where: { id }, select: { name: true, email: true, profilePhotoUrl: true, nickname: true, country: true, timezone: true, currency: true, dateFormat: true, timeFormat: true, theme: true, accentColor: true } }) : null;
  const menu = <AccountMenu role={role === "ADMIN" ? "ADMIN" : "MEMBER"} name={me?.name ?? user?.name ?? null} email={me?.email ?? user?.email ?? null} avatarUrl={me?.profilePhotoUrl ?? null} />;

  if (role === "ADMIN") {
    return (
      <div className="flex min-h-screen flex-col pb-16">
        <PageHeader title="Account" />
        {menu}
        <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
          <SettingsPanel title="Your account">
            <div id="account-password" className="scroll-mt-20"><ChangePasswordCard role={role} /></div>
            <div id="account-storage" className="scroll-mt-20"><PersonalStorageCard /></div>
            <InstallAppCard />
          </SettingsPanel>
        </div>
      </div>
    );
  }

  const asked = (await searchParams).section;
  const section = MEMBER_SECTIONS.find((s) => s === asked);
  if (!section) {
    return (
      <div className="flex min-h-screen flex-col pb-16">
        <PageHeader title="Account" />
        {menu}
        <div className="mx-auto w-full max-w-2xl px-4"><InstallAppCard /></div>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title="Account" />
      <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        <Link href="/account" className="mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-fg hover:bg-surface-muted">
          <ArrowLeft size={18} aria-hidden="true" /> Back to Account
        </Link>
        {(section === "profile" || section === "region" || section === "appearance") && me && <MemberProfile profile={me} part={section} />}
        {section === "security" && <SettingsPanel title={TITLES.security}><SecurityPanel role="MEMBER" /></SettingsPanel>}
        {section === "storage" && <SettingsPanel title={TITLES.storage}><PersonalStorageCard /></SettingsPanel>}
        {section === "help" && (
          <SettingsPanel title={TITLES.help}>
            <div className="px-5 pt-4 sm:px-10"><ContactPanel name={user?.name ?? ""} email={user?.email ?? ""} /></div>
            <HelpGuides admin={false} />
          </SettingsPanel>
        )}
        {section === "membership" && <SettingsPanel title={TITLES.membership}><MembershipPanel /></SettingsPanel>}
        {section === "planned" && <SettingsPanel title={TITLES.planned}><PlannedPanel /></SettingsPanel>}
        {section === "about" && <SettingsPanel title={TITLES.about}><div className="px-5 pt-4 sm:px-10"><AboutPanel /></div></SettingsPanel>}
      </div>
    </div>
  );
}
