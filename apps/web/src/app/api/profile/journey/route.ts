import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { categoryOf, JOURNEY_FOLDER, parseMilestone, type MilestoneInput } from "@/lib/journey";
import { ATTACHMENT_RULES, journeyUser, MILESTONE_SELECT } from "@/lib/journeyServer";
import { claimModuleFile } from "@/lib/moduleDocs";
import { checkJourneyQuota } from "@/lib/quotas";

export const runtime = "nodejs";

// GET /api/profile/journey[?category=EDUCATION] -> { milestones }: this account's, by sortOrder (the page and the app
// order them by year themselves, lib/journey.ts byTimeline)
export async function GET(req: NextRequest) {
  const userId = await journeyUser();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const category = req.nextUrl.searchParams.get("category");
  if (category && !categoryOf(category)) return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  const milestones = await prisma.lifeMilestone.findMany({ where: { userId, ...(category ? { category } : {}) }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: MILESTONE_SELECT });
  return NextResponse.json({ milestones });
}

// POST /api/profile/journey { title, category, subCategory?, year, status?, institutionOrOrg?, location?, description?,
//   metrics?, skillsOrTags?, sortOrder?, realmCoordinates?, fileId? } -> 201 the new milestone
export async function POST(req: NextRequest) {
  const userId = await journeyUser();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const quota = await checkJourneyQuota(userId);
  if (!quota.allowed) return NextResponse.json({ error: quota.error }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Send the milestone as JSON" }, { status: 400 });
  const parsed = parseMilestone(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  let file: { id: string; fileName: string } | null = null;
  if (body.fileId) {
    const claimed = await claimModuleFile(userId, body.fileId, JOURNEY_FOLDER, ATTACHMENT_RULES);
    if (!claimed.file) return NextResponse.json({ error: claimed.error }, { status: 400 });
    file = claimed.file;
  }
  const data = parsed.data as MilestoneInput;
  const milestone = await prisma.lifeMilestone.create({
    data: {
      ...data, userId, metrics: data.metrics ?? undefined, realmCoordinates: data.realmCoordinates ?? undefined,
      driveFileId: file?.id ?? null, driveFileName: file?.fileName ?? null,
    },
    select: MILESTONE_SELECT,
  });
  return NextResponse.json(milestone, { status: 201 });
}
