"use client";

import { createContext, useContext } from "react";

// Where this account starts (the admin: Home; a member: their MEMBER_HOME), set by the dashboard layout from the
// server's role, so a client component can link there without asking for the role (CLAUDE.md, view-layer isolation).
export type StartPage = { href: string; label: string };
const Ctx = createContext<StartPage>({ href: "/dashboard", label: "Home" });

export function StartPageProvider({ value, children }: { value: StartPage; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStartPage = () => useContext(Ctx);
