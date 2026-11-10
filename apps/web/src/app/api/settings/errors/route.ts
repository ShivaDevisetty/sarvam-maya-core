import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// GET /api/settings/errors: the error log for Settings > System Telemetry, admin only. The 100 most recently seen
// error groups; the hashed address used for rate limits never leaves the server.
export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(user.role)) return NextResponse.json({ error: "Admins only" }, { status: 403 });

  const errors = await prisma.errorLog.findMany({
    orderBy: { lastSeen: "desc" },
    take: 100,
    select: { id: true, source: true, kind: true, name: true, message: true, route: true, frame: true, platform: true, role: true, release: true, count: true, firstSeen: true, lastSeen: true },
  });
  return NextResponse.json({ errors });
}
