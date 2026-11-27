"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { FramedPhoto } from "@/components/ui/FramedPhoto";

// Phones: the account's photo at the top right of each page header opens the full-screen Account page
// (docs/mobile-ui/README.md). The layout passes the name and photo from the database, so a change shows at once.
type Account = { name: string | null; avatarUrl: string | null };
const AccountContext = createContext<Account | null>(null);

export function AccountProvider({ value, children }: { value: Account; children: ReactNode }) {
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function AccountChip() {
  const account = useContext(AccountContext);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [account?.avatarUrl]);
  if (!account) return null;
  const name = account.name?.trim() || "Account";
  return (
    <Link href="/account" aria-label={`Account: ${name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full">
      {account.avatarUrl && !failed ? (
        <FramedPhoto url={account.avatarUrl} onError={() => setFailed(true)} className="h-9 w-9 rounded-full" />
      ) : (
        <span className="grid h-9 w-9 place-items-center rounded-full bg-container text-sm font-semibold text-on-container">{name.charAt(0).toUpperCase()}</span>
      )}
    </Link>
  );
}
