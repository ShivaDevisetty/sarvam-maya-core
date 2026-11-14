import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { setSidebarSize } from "@/lib/preferences";

// PATCH /api/preferences/sidebar/size { collapsed?: boolean, width?: number } -> { collapsed, width }: the laptop
// sidebar's fold and width for this account (ADR 0018; members have the sidebar too). Other fields are ignored and the
// width is kept to 200–320 px (components/sidebar/sidebarSize.ts).
export async function PATCH(req: NextRequest) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (typeof body.collapsed === "boolean") patch.collapsed = body.collapsed;
  if (typeof body.width === "number" && Number.isFinite(body.width)) patch.width = body.width;
  return NextResponse.json(await setSidebarSize(user.id, patch));
}
