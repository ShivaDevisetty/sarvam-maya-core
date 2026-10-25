import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin } from "@/lib/auth";
import { getDisplayPrefs, updateDisplayPrefs } from "@/lib/preferences";

// This account's own display settings (lib/display.ts): number format, percentages, first day of the week, text
// contrast, animations, number count-up and compact headers. Kept in User.preferences.display.
async function userId() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? user.id : null;
}

// GET /api/preferences/display
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getDisplayPrefs(id));
}

// PATCH /api/preferences/display { numberFormat?, shortNumbers?, ... } - invalid fields are ignored
export async function PATCH(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  return NextResponse.json(await updateDisplayPrefs(id, body));
}
