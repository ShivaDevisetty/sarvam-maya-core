import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CashewFrame } from "./CashewFrame";

// Money > Budget: the Cashew app (github.com/jameskokoska/Cashew, GPL-3.0) with a small patch (apps/web/public/cashew-source/cashew.patch),
// built for the web and served from public/cashew (docs/adr/0007-cashew-budget.md). Its data stays in this browser in
// Cashew's own database, separate from Spending; its look and language follow this account's settings.
// Budget's settings and other utility screens live in Settings › Budget tools since 2026-11-14, so the old
// ?open=settings link goes there.
export default async function BudgetPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  if (open === "settings") redirect("/settings?section=budget-tools&page=settings");
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { palette: true, theme: true, accentColor: true, language: true, timeFormat: true, preferences: true } }) : null;
  return (
    <CashewFrame
      look={{ palette: user?.palette ?? "standard", theme: user?.theme ?? "system", accent: user?.accentColor ?? null, language: user?.language ?? "en", timeFormat: user?.timeFormat, display: (user?.preferences as { display?: unknown } | null)?.display }}
    />
  );
}
