import { redirect } from "next/navigation";

// Wealth's own address (ADR 0021): the module still lives at /banking; ?tab= carries over.
export default async function WealthPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tab = (await searchParams).tab;
  redirect(typeof tab === "string" && /^[a-z]+$/.test(tab) ? `/banking?tab=${tab}` : "/banking");
}
