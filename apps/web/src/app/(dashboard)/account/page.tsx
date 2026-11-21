import { getServerSession } from "next-auth";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { PersonalStorageCard } from "@/components/storage/PersonalStorageCard";
import { InstallAppCard } from "@/components/InstallPrompt";
import { PageHeader } from "@/components/ui/PageHeader";
import { SettingsPanel } from "@/components/settings/MacControls";
import { ContactPanel } from "@/components/settings/ContactPanel";
import { authOptions, type UserRole } from "@/lib/auth";

// A member's own account. Settings is the admin's; the admin has this card under Settings › Security.
export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role: UserRole; name?: string | null; email?: string | null } | undefined;
  const role = user?.role ?? "MEMBER"; // the layout has already turned away anyone signed out
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title="Account" />
      <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        <SettingsPanel title="Your account">
          <ChangePasswordCard role={role} />
          <PersonalStorageCard />
          <InstallAppCard />
        </SettingsPanel>
        {/* A member's way to reach the admin: a support ticket, answered in Support. The admin has it in Settings › About. */}
        {role === "MEMBER" && (
          <div className="mt-6">
            <SettingsPanel title="Contact us"><div className="px-5 pt-4 sm:px-10"><ContactPanel name={user?.name ?? ""} email={user?.email ?? ""} /></div></SettingsPanel>
          </div>
        )}
      </div>
    </div>
  );
}
