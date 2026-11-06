import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * GET /api/settings/telemetry
 * Admin-only telemetry meter measuring Neon 512 MB database consumption,
 * table row counts, and serverless pooling connectivity.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    // 1. Meter total Postgres database size in bytes
    const [size] = await prisma.$queryRawUnsafe<{ size_bytes: string | number | bigint }[]>(
      "SELECT pg_database_size(current_database()) as size_bytes;"
    );
    const sizeBytes = Number(size.size_bytes);

    const sizeMb = Number((sizeBytes / (1024 * 1024)).toFixed(2));
    const maxMb = 512; // Neon Free Tier limit
    const percentUsed = Number(Math.min(100, (sizeMb / maxMb) * 100).toFixed(1));

    // 2. Table row count breakdowns
    const [users, activeUsers, expenses, weighIns, dexa, docs, trips, vault] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.expenseTransaction.count(),
      prisma.bodyMeasurement.count(),
      prisma.dexaScan.count(),
      prisma.healthDocument.count(),
      prisma.trip.count(),
      prisma.vaultItem.count(),
    ]);

    const health = weighIns + dexa + docs;

    // 3. When each daily cron last ran (it leaves an audit row every time)
    const lastRun = async (action: string) =>
      (await prisma.auditLog.findFirst({ where: { action }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }))?.createdAt.toISOString() ?? null;
    const [daily, recurring] = await Promise.all([lastRun("cron.daily"), lastRun("cron.recurring")]);

    // 4. Neon connection pooling check
    const dbUrl = process.env.DATABASE_URL || "";
    const isPooled = dbUrl.includes("-pooler");
    const host = dbUrl.split("@")[1]?.split("/")[0] || "localhost";

    return NextResponse.json({
      dbSize: {
        bytes: sizeBytes,
        mb: sizeMb,
        maxMb,
        percent: percentUsed,
      },
      tables: {
        users,
        activeUsers,
        expenses,
        health,
        trips,
        vault,
      },
      crons: { daily, recurring },
      neon: {
        isPooled,
        host,
        status: isPooled ? "Active (-pooler.neon.tech PgBouncer)" : "Direct PostgreSQL Connection",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load telemetry";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

