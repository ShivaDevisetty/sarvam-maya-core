import { VaultApp } from "@/components/vault/VaultApp";

// Password Vault: a CyberArk-style front end on Vaultwarden (see VAULT.md). Everything secret stays in Vaultwarden;
// the page talks only to /api/vault, which talks to this admin's bw serve on 127.0.0.1.
export default function VaultPage() {
  return <VaultApp />;
}
