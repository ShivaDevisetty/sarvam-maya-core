import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FITNESS_SECTIONS, type FitnessKey } from "@/lib/fitnessSections";
import { FITNESS_FOLDER } from "@/lib/fitnessLog";
import { adoptLegacyDocs, removeModuleDocs } from "@/lib/moduleDocs";

// Shared by the /api/fitness routes: session + FITNESS permission check.
export async function getFitnessUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const userId = (session.user as any).id as string;
  const role = (session.user as any).role;

  const allowed = isAdmin(role);
  if (!allowed) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId) };
}

// ---- Generic section routes (/api/fitness/<section>), same pattern as Banking ----
export const fitnessDelegates: Record<FitnessKey, any> = {
  workouts: prisma.workout,
  body: prisma.bodyMeasurement,
  daily: prisma.dailyLog,
  dexa: prisma.dexaScan,
  goals: prisma.fitnessGoal,
};

export function getFitnessSection(name: string) {
  return Object.prototype.hasOwnProperty.call(FITNESS_SECTIONS, name) ? FITNESS_SECTIONS[name as FitnessKey] : null;
}

// "<section>:<id>" -> true when that record exists and belongs to the user
export async function ownsFitnessRef(userId: string, ref: string) {
  const [section, id, ...rest] = ref.split(":");
  if (rest.length || !id) return false;
  // A diet phase owns its plan file (Fitness › Diet).
  if (section === "diet") return Boolean(await prisma.dietPhase.findFirst({ where: { id, userId }, select: { id: true } }));
  if (!getFitnessSection(section)) return false;
  return Boolean(await fitnessDelegates[section as FitnessKey].findFirst({ where: { id, userId }, select: { id: true } }));
}

export async function logFitness(userId: string, action: string, entityId: string, summary: string) {
  await prisma.activityLog.create({ data: { userId, module: "FITNESS", action, entityId, summary } });
}

// Fitness documents keep their file in Files › Documents › Fitness (see lib/moduleDocs).
export const removeHealthDocs = (userId: string, where: { id?: string; ownerRef?: string }) => removeModuleDocs("healthDocument", userId, where);
export const adoptLegacyHealthDocs = (userId: string) => adoptLegacyDocs("healthDocument", userId, FITNESS_FOLDER);
