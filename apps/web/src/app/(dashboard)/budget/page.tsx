import { BudgetShell } from "@/components/expenses/BudgetShell";

// Money › Budget: every account's own money module, native on Neon (ADR 0019; it replaced Spending at /expenses and
// the embedded Cashew app). Who may open it is decided in lib/admins.ts; each API route checks again.
export default function BudgetPage() {
  return <BudgetShell />;
}
