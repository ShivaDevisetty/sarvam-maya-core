import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { PageHeader } from "@/components/ui/PageHeader";

// A member's own account. Settings is the admin's; the admin has this card under Privacy & Security.
export default function AccountPage() {
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title="Account" />
      <div className="mx-auto w-full max-w-2xl p-5 sm:p-8">
        <ChangePasswordCard />
      </div>
    </div>
  );
}
