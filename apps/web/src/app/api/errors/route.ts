import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { entryFromReport, ipHashOf, MAX_REPORT_BYTES } from "@/lib/errorLog";
import { recordError } from "@/lib/errorLogServer";

export const runtime = "nodejs";

// POST /api/errors: a browser reports an error (components/ErrorReporter.tsx, the error pages). Open to signed-out
// pages too, so the sign-in page's errors arrive, and bounded instead: JSON only (a cross-site form can't send it
// without a preflight this route never answers), 8 KB at most, and the rate limits in lib/errorLogServer.ts.
// Everything kept is reduced on the server (lib/errorLog.ts); members' messages aren't kept at all.
export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return NextResponse.json({ error: "JSON only" }, { status: 415 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_REPORT_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const text = await req.text();
  if (text.length > MAX_REPORT_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const session = await getServerSession(authOptions).catch(() => null);
  const role = (session?.user as { role?: string } | undefined)?.role ?? null;
  const entry = entryFromReport(body, { role, userAgent: req.headers.get("user-agent") });
  if (typeof entry === "string") return NextResponse.json({ error: entry }, { status: 400 });

  // Vercel puts the caller's address first in x-forwarded-for (as lib/auth.ts reads it).
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim() || null;
  const recorded = await recordError(entry, ipHashOf(ip, process.env.NEXTAUTH_SECRET ?? ""));
  return recorded ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Too many reports" }, { status: 429 });
}
