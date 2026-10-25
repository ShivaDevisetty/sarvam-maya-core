import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { AppIcon } from "@/components/icons/AppIcon";

// Passwords live in Bitwarden (a free bitwarden.com account), never in this app or its database (ADR 0005).
// This page only links there. BITWARDEN_URL can point at another Bitwarden-compatible web vault.
export default function VaultPage() {
  const href = process.env.BITWARDEN_URL || "https://vault.bitwarden.com";
  return (
    <div className="min-h-screen">
      <PageHeader title="Vault" />
      <div className="flex flex-col gap-6 p-5 sm:p-8">
      <Card className="flex max-w-xl flex-col items-start gap-4">
        <span className="flex items-center gap-3 text-lg font-semibold"><AppIcon name="vault" size={22} />Passwords are kept in Bitwarden</span>
        <p className="text-sm text-muted">Logins, cards and secure notes are stored and encrypted by Bitwarden. Open your vault there, or use the Bitwarden app or browser extension.</p>
        <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent">Open Bitwarden</a>
      </Card>
      </div>
    </div>
  );
}
