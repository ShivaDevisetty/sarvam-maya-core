import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const maxDuration = 30;

const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT ||
  "SarvamMaya/1.0 (https://sarvam-maya-core.vercel.app)";

export interface GeocodeResult {
  displayName: string;
  latitude: number | null;
  longitude: number | null;
  country: string | null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawQuery = searchParams.get("q") ?? "";
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    return NextResponse.json({ results: [], data: [], cached: false });
  }

  // Step 1: Check database geocache first
  try {
    const cached = await prisma.geocache.findUnique({
      where: { query },
    });

    if (cached) {
      const data: GeocodeResult[] = [
        {
          displayName: cached.displayName,
          latitude: cached.latitude,
          longitude: cached.longitude,
          country: cached.country,
        },
      ];
      return NextResponse.json({ cached: true, data, results: data });
    }
  } catch {
    // If DB read fails, fall through to external fetch
  }

  // Step 2: Query OpenStreetMap Nominatim search API
  try {
    const endpoint = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      query
    )}&format=json&limit=5&addressdetails=1`;

    const res = await fetch(endpoint, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      // Return degraded response on 429 (rate-limit) or upstream errors without crashing
      return NextResponse.json({ cached: false, data: [], results: [] });
    }

    const hits = (await res.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      address?: {
        country?: string;
      };
    }>;

    if (!Array.isArray(hits) || hits.length === 0) {
      return NextResponse.json({ cached: false, data: [], results: [] });
    }

    const results: GeocodeResult[] = hits.map((hit) => ({
      displayName: hit.display_name ?? query,
      latitude: hit.lat ? parseFloat(hit.lat) : null,
      longitude: hit.lon ? parseFloat(hit.lon) : null,
      country: hit.address?.country ?? null,
    }));

    // Step 3: Save the top result to Geocache table for future requests
    const top = results[0];
    if (top) {
      try {
        await prisma.geocache.upsert({
          where: { query },
          update: {
            displayName: top.displayName,
            latitude: top.latitude,
            longitude: top.longitude,
            country: top.country,
          },
          create: {
            query,
            displayName: top.displayName,
            latitude: top.latitude,
            longitude: top.longitude,
            country: top.country,
          },
        });
      } catch {
        // Concurrency or constraint error: ignore gracefully
      }
    }

    return NextResponse.json({ cached: false, data: results, results });
  } catch {
    // Graceful error handling for timeouts or network failure
    return NextResponse.json({ cached: false, data: [], results: [] });
  }
}
