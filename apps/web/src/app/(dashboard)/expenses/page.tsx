import { redirect } from "next/navigation";
import { budgetHrefFor } from "@/lib/budgetTabs";

// Spending became Budget (ADR 0019): old links, bookmarks and notifications land on the same tab there.
export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(asked)) for (const one of [value ?? []].flat()) params.append(key, one);
  redirect(budgetHrefFor(params));
}
