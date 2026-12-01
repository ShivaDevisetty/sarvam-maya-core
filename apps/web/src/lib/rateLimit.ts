import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { limitKey, overLimit, RATE_WINDOW_MS, refusal, type LimitKind } from "@/lib/rateLimitCore";

// Counts one lookup for this account and answers null, or the 429 to send when it's past the limit (rateLimitCore.ts).
// The rows are login_attempts', which the daily cron empties after 24 hours; a refused lookup isn't counted. Requests
// running side by side can pass the limit by as many as there are of them.
export async function limited(kind: LimitKind, userId: string): Promise<NextResponse | null> {
  const email = limitKey(kind, userId);
  const since = (ms: number) => prisma.loginAttempt.count({ where: { email, createdAt: { gte: new Date(Date.now() - ms) } } });
  const [recent, today] = await Promise.all([since(RATE_WINDOW_MS), since(86_400_000)]);
  if (overLimit(kind, recent, today)) {
    const { error, retryAfter } = refusal(kind, today);
    return NextResponse.json({ error }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) } });
  }
  await prisma.loginAttempt.create({ data: { email } });
  return null;
}
