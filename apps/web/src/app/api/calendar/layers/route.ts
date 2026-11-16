import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { taskRange } from "@/lib/calendarTasks";
import { layerItems } from "@/lib/calendarLayersServer";

// GET /api/calendar/layers?from=YYYY-MM-DD&to=YYYY-MM-DD (to excluded, at most 62 days): the data owner's dated things
// from other modules, as Calendar layers (lib/calendarLayersServer.ts). Admin only, like Calendar.
export async function GET(request: Request) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdmin(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = await dataOwnerOf(user.id);
  const { searchParams } = new URL(request.url);
  const range = taskRange(searchParams.get("from"), searchParams.get("to"));
  if (!range) return NextResponse.json({ error: "from and to must be dates (YYYY-MM-DD), to after from, at most 62 days apart" }, { status: 400 });
  return NextResponse.json({ items: await layerItems(userId, range) });
}
