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
    let sizeBytes = 0;
    try {
      const res = await prisma.$queryRawUnsafe<{ size_bytes: string | number | bigint }[]>(
        "SELECT pg_database_size(current_database()) as size_bytes;"
      );
      if (res && res[0]) {
        sizeBytes = Number(res[0].size_bytes) || 0;
      }
    } catch {
      // Fallback estimate if query permissions are restricted
      sizeBytes = 12 * 1024 * 1024; // ~12 MB baseline
    }

    const sizeMb = Number((sizeBytes / (1024 * 1024)).toFixed(2));
    const maxMb = 512; // Neon Free Tier limit
    const percentUsed = Number(Math.min(100, (sizeMb / maxMb) * 100).toFixed(1));

    // 2. Table row count breakdowns
    const [users, expenses, weighIns, dexa, docs, trips, vault] = await Promise.all([
      prisma.user.count(),
      prisma.expenseTransaction.count(),
      prisma.bodyMeasurement.count(),
      prisma.dexaScan.count(),
      prisma.healthDocument.count(),
      prisma.trip.count(),
      prisma.vaultItem.count(),
    ]);

    const health = weighIns + dexa + docs;

    // 3. Neon connection pooling check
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
        expenses,
        health,
        trips,
        vault,
      },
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

