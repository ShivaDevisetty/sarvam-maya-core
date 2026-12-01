import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { BudgetShell } from "@/components/expenses/BudgetShell";
import { authOptions, isAdmin } from "@/lib/auth";

// The module is called Cashflow (ADR 0021); its address stays /budget, and /cashflow redirects here.
export const metadata = { title: "Cashflow · Sarvix Core" };

// Money › Budget: every account's own money module, native on Neon (ADR 0019; it replaced Spending at /expenses and
// the embedded Sarvix app). Who may open it is decided in lib/admins.ts; each API route checks again.
// The role comes from the server: only the admin has Wealth, so only the admin's account cards get "Include in Wealth".
export default async function BudgetPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  // The signed-in account's own country chooses the payment methods and bills to suggest (lib/regionalPresets.ts).
  const me = user?.id ? await prisma.user.findUnique({ where: { id: user.id }, select: { country: true } }) : null;
  return <BudgetShell wealth={isAdmin(user?.role)} country={me?.country ?? null} />;
}
