import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { LIABILITY_SECTIONS } from "@/lib/bankingSections";
import { captureSnapshotsIfStale, getBankingUser } from "@/lib/bankingServer";

type Row = { currency: string; month: Date; assets: Prisma.Decimal | null; liabilities: Prisma.Decimal | null };

// GET /api/banking/snapshots?months=6&currency=USD|INR|ALL
// Per currency, [{ month, assets, liabilities, net }] rolled up in SQL. Months with no snapshot are left out.
// Also the daily capture trigger: the first call of the day refreshes this month's snapshots.
export async function GET(req: NextRequest) {
  const auth = await getBankingUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  await captureSnapshotsIfStale(userId);

  const months = Math.min(24, Math.max(1, Number(req.nextUrl.searchParams.get("months")) || 6));
  const currency = req.nextUrl.searchParams.get("currency");
  const from = new Date(); from.setUTCDate(1); from.setUTCMonth(from.getUTCMonth() - (months - 1));
  const fromDay = from.toISOString().slice(0, 10);

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT "currency", "capturedOn" AS month,
      SUM(CASE WHEN "section" IN (${Prisma.join([...LIABILITY_SECTIONS])}) THEN 0 ELSE "balance" END) AS assets,
      SUM(CASE WHEN "section" IN (${Prisma.join([...LIABILITY_SECTIONS])}) THEN "balance" ELSE 0 END) AS liabilities
    FROM "balance_snapshots"
    WHERE "userId" = ${userId} AND "capturedOn" >= ${fromDay}::date
      ${currency && currency !== "ALL" ? Prisma.sql`AND "currency" = ${currency}` : Prisma.empty}
    GROUP BY "currency", "capturedOn"
    ORDER BY "capturedOn"`;

  const out: Record<string, { month: string; assets: number; liabilities: number; net: number }[]> = {};
  for (const row of rows) {
    const assets = Number(row.assets ?? 0);
    const liabilities = Number(row.liabilities ?? 0);
    (out[row.currency] ??= []).push({ month: row.month.toISOString().slice(0, 7), assets, liabilities, net: assets - liabilities });
  }
  return NextResponse.json({ currencies: out });
}
