import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFitnessUser } from "@/lib/fitnessApi";

// GET /api/fitness/diet - the current user's diet plan with meals in order (null when none)
export async function GET() {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const plan = await prisma.dietPlan.findUnique({
    where: { userId: auth.userId },
    include: { meals: { orderBy: { sortOrder: "asc" } } },
  });
  return NextResponse.json(plan);
}
