import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getRates } from "@/lib/fx";

// GET /api/fx -> { base: "USD", rates: { INR: 95.83, ... }, asOf: "2026-09-30", stale } or 503 if we have never
// had a rate (first start with no internet). Signed-in users only; the rates themselves are public data.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rates = await getRates();
  return rates ? NextResponse.json(rates, { headers: { "Cache-Control": "private, max-age=600" } }) : NextResponse.json({ error: "No exchange rate yet. It is fetched once Frankfurter (frankfurter.app) can be reached." }, { status: 503 });
}
