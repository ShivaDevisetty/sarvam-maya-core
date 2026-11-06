import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDashboardPrefs, updateDashboardPrefs } from "@/lib/preferences";

// The user's own Home page preferences (video, info bar, motion, mascot). Only needs a session.
async function userId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

// GET /api/preferences/dashboard
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getDashboardPrefs(id));
}

// PATCH /api/preferences/dashboard { mood?, bar?, motion?, mascot? } - invalid fields are ignored (mood = a video's file id)
export async function PATCH(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  return NextResponse.json(await updateDashboardPrefs(id, body));
}
