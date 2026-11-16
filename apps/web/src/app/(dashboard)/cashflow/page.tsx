import { redirect } from "next/navigation";
import { budgetHrefFor } from "@/lib/budgetTabs";

// Cashflow's own address (ADR 0021): the module still lives at /budget, so links, bookmarks and the phone app keep
// working; this lands on the same tab there.
export default async function CashflowPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(asked)) for (const one of [value ?? []].flat()) params.append(key, one);
  redirect(budgetHrefFor(params));
}
