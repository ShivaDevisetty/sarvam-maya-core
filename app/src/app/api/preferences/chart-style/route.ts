import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CHART_MODULES, CHART_STYLE_IDS, toChartStyle, type ChartModule } from "@/components/charts/chartStyles";

// Per-user chart style per module, stored in User.chartStyles. Only needs a session: it is the user's own
// display preference, readable by anyone who can open the module that uses it.
async function userId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

const read = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

// GET /api/preferences/chart-style -> { banking: "doughnut", expenses: "sankey" }
export async function GET() {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id }, select: { chartStyles: true } });
  const saved = read(user?.chartStyles);
  return NextResponse.json(Object.fromEntries(CHART_MODULES.map((module) => [module, toChartStyle(saved[module])])));
}

// PUT /api/preferences/chart-style { module, style }
export async function PUT(req: NextRequest) {
  const id = await userId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!(CHART_MODULES as readonly unknown[]).includes(body?.module) || !(CHART_STYLE_IDS as readonly unknown[]).includes(body?.style)) {
    return NextResponse.json({ error: `module must be one of ${CHART_MODULES.join(", ")} and style one of ${CHART_STYLE_IDS.join(", ")}` }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id }, select: { chartStyles: true } });
  const next = { ...read(user?.chartStyles), [body.module as ChartModule]: body.style };
  await prisma.user.update({ where: { id }, data: { chartStyles: next } });
  return NextResponse.json(next);
}
