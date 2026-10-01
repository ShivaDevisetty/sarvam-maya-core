import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { reverseGeocode } from "@/lib/geocode";

// GET /api/trips/reverse?lat=38.7&lng=-9.1 -> the place at a map click, to pre-fill "Add a place".
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" | "USER" } | undefined;
  if (!user || !(await canAccessModule(user.id, user.role, "TRAVEL", true))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const lat = Number(req.nextUrl.searchParams.get("lat")), lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return NextResponse.json({ error: "lat and lng are required" }, { status: 400 });
  const place = await reverseGeocode(lat, lng);
  return NextResponse.json(place ?? { lat, lng, name: null, country: null, countryCode: null });
}
