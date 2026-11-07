import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CashewFrame } from "./CashewFrame";

// Money > Budget: the Cashew app (github.com/jameskokoska/Cashew, GPL-3.0) with a small patch (apps/web/public/cashew-source/cashew.patch),
// built for the web and served from public/cashew (docs/adr/0007-cashew-budget.md). Its data stays in this browser in
// Cashew's own database, separate from Spending; its look and language follow this account's settings.
// ?open=settings (Settings > Budget) opens Cashew's settings.
export default async function BudgetPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { palette: true, theme: true, accentColor: true, language: true, timeFormat: true, preferences: true } }) : null;
  const { open } = await searchParams;
  return (
    <CashewFrame
      look={{ palette: user?.palette ?? "standard", theme: user?.theme ?? "system", accent: user?.accentColor ?? null, language: user?.language ?? "en", timeFormat: user?.timeFormat, display: (user?.preferences as { display?: unknown } | null)?.display }}
      openSettings={open === "settings"}
    />
  );
}
