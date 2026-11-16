import { NextResponse } from "next/server";
import { getBankingUser } from "@/lib/bankingServer";
import { liveAccounts } from "@/lib/wealthLive";

// GET /api/banking/live -> [{ id, name, kind, currency, balance, owed, link, section }]: the Cashflow accounts counted
// live in Wealth (ADR 0021). Wealth is the admin's, like its other sections.
export async function GET() {
  const auth = await getBankingUser("accounts");
  if (auth.error) return auth.error;
  return NextResponse.json(await liveAccounts(auth.userId!));
}
