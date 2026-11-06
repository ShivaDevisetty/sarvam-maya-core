import type { Prisma, PrismaClient } from "@prisma/client";

// The admin's starter journey (My Journey), tagged "seed" so it's easy to find and replace with the real story.
// Migration 20261110000000_seed_admin_journey adds the same rows to the live admin once, if their journey is empty;
// keep the two in step.
export const JOURNEY_SEED: Omit<Prisma.LifeMilestoneCreateManyInput, "userId" | "id">[] = [
  { title: "Primary School", category: "EDUCATION", subCategory: "SCHOOL", year: "2004-2014", status: "COMPLETED", description: "Where it all began: the first classroom, the first friends." },
  { title: "Intermediate / Junior Prep", category: "EDUCATION", year: "2014-2016", status: "COMPLETED", description: "Two years of preparation for engineering." },
  { title: "B.Tech Computer Science", category: "EDUCATION", subCategory: "DEGREE", year: "2016-2020", status: "COMPLETED", description: "Computer science fundamentals, systems and first real projects." },
  { title: "Software Engineer", category: "CAREER", subCategory: "JOB", year: "2020-2022", status: "COMPLETED", description: "The first engineering role: shipping production software." },
  { title: "Senior Full-Stack Lead", category: "CAREER", subCategory: "JOB", year: "2022-2025", status: "COMPLETED", description: "Leading full-stack delivery, from design to production." },
  { title: "Sarvix Core Founder & Architect", category: "CAREER", subCategory: "BUSINESS", year: "2025+", status: "IN_PROGRESS", description: "Building Sarvix: one private home for a family's life and data.", realmCoordinates: { x: 640, y: 300, biome: "citadel" } },
  { title: "Dream Eco-Villa", category: "ASSET_GOAL", subCategory: "HOME", year: "2024-2028", status: "IN_PROGRESS", description: "An eco-luxury villa with a solar microgrid and a pool.", metrics: { stage: 13, totalStages: 20, areaSqFt: 4200 } },
  { title: "GT Touring EV", category: "ASSET_GOAL", subCategory: "CAR", year: "2025-2027", status: "IN_PROGRESS", description: "Saving towards an electric grand tourer.", metrics: { saved: 49500, target: 110000, currency: "USD" } },
  { title: "Physical 24K Gold Reserve", category: "ASSET_GOAL", subCategory: "GOLD", year: "2024-2030", status: "IN_PROGRESS", description: "A physical 24K gold reserve, built gram by gram.", metrics: { currentGrams: 140, targetGrams: 250 } },
  { title: "Equestrian Show Jumping & Trail Riding", category: "SPORTS_HOBBIES", subCategory: "HORSE_RIDING", year: "2024+", status: "IN_PROGRESS", description: "Show jumping in the arena and long rides on the trails." },
  { title: "Half-Marathon", category: "SPORTS_HOBBIES", subCategory: "RUNNING", year: "2024", status: "COMPLETED", description: "The first 21.1 km, finished.", metrics: { distanceKm: 21.1 } },
  { title: "Autonomous AI Mesh Network", category: "FUTURE_HORIZON", subCategory: "GOAL", year: "2027", status: "HORIZON", description: "A self-running network of AI agents across every device at home." },
  { title: "Celestial Retreat & Research Lab", category: "FUTURE_HORIZON", subCategory: "DREAM", year: "2030+", status: "HORIZON", description: "A mountain retreat with an observatory and a research lab." },
].map((m) => ({ ...m, skillsOrTags: ["seed"] }));

// Adds the starter journey only to an admin whose journey is empty, so a re-seed never duplicates or overwrites it.
export async function seedJourney(prisma: PrismaClient, userId: string) {
  if (await prisma.lifeMilestone.count({ where: { userId } })) return;
  await prisma.lifeMilestone.createMany({ data: JOURNEY_SEED.map((m, i) => ({ ...m, id: `seed_j${i + 1}_${userId}`, userId })) });
}
