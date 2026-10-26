import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const USER_AGENT = process.env.NOMINATIM_USER_AGENT || "sarvam-maya-core (internal.family@sarvam.local)";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "0");
  const lng = parseFloat(searchParams.get("lng") || "0");

  if (!lat || !lng || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Valid lat and lng coordinates required" }, { status: 400 });
  }

  const latRounded = Math.round(lat * 1000) / 1000;
  const lngRounded = Math.round(lng * 1000) / 1000;

  // 1. Check PostgreSQL geocache first
  const cached = await prisma.geocache.findFirst({
    where: { latRounded, lngRounded },
  });

  if (cached) {
    return NextResponse.json({ displayName: cached.displayName, cached: true });
  }

  // 2. Fetch from OpenStreetMap Nominatim with safe timeout and User-Agent
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latRounded}&lon=${lngRounded}`,
      {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Language": "en",
        },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!res.ok) {
      const fallbackName = `${latRounded}, ${lngRounded}`;
      return NextResponse.json({ displayName: fallbackName, cached: false });
    }

    const data = await res.json().catch(() => ({}));
    const displayName = data.display_name || `${latRounded}, ${lngRounded}`;

    // Cache in database
    await prisma.geocache.create({
      data: { latRounded, lngRounded, displayName },
    });

    return NextResponse.json({ displayName, cached: false });
  } catch {
    return NextResponse.json({ displayName: `${latRounded}, ${lngRounded}`, cached: false });
  }
}

