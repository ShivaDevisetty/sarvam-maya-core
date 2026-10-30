import { VaultApp } from "@/components/vault/VaultApp";

// Password Vault: CyberArk-style UI, encrypted on the server (AES-256-GCM) and stored in Postgres.
export default function VaultPage() {
  return <VaultApp />;
}
