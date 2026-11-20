import { getServerSession } from "next-auth";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { PersonalStorageCard } from "@/components/storage/PersonalStorageCard";
import { InstallAppCard } from "@/components/InstallPrompt";
import { PageHeader } from "@/components/ui/PageHeader";
import { SettingsPanel } from "@/components/settings/MacControls";
import { authOptions, type UserRole } from "@/lib/auth";

// A member's own account. Settings is the admin's; the admin has this card under Settings › Security.
export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role: UserRole } | undefined)?.role ?? "MEMBER"; // the layout has already turned away anyone signed out
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title="Account" />
      <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        <SettingsPanel title="Your account">
          <ChangePasswordCard role={role} />
          <PersonalStorageCard />
          <InstallAppCard />
        </SettingsPanel>
      </div>
    </div>
  );
}
