import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getChartStyles, setChartStyle } from "@/lib/preferences";
import { CHART_MODULES, CHART_STYLE_IDS, type ChartModule, type ChartStyle } from "@/components/charts/chartStyles";

// Per-user chart style per module (User.preferences.chartStyles). Only needs a session: it is the user's own
// display preference, readable by anyone who can open the module that uses it.
async function userId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

// GET /api/preferences/chart-style -> { banking: "doughnut", expenses: "sankey" }
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getChartStyles(id));
}

// PUT /api/preferences/chart-style { module, style }
export async function PUT(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!(CHART_MODULES as readonly unknown[]).includes(body?.module) || !(CHART_STYLE_IDS as readonly unknown[]).includes(body?.style)) {
    return NextResponse.json({ error: `module must be one of ${CHART_MODULES.join(", ")} and style one of ${CHART_STYLE_IDS.join(", ")}` }, { status: 400 });
  }
  await setChartStyle(id, body.module as ChartModule, body.style as ChartStyle);
  return NextResponse.json(await getChartStyles(id));
}
