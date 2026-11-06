import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedExpenses } from "./expenseSeedData";
import { seedJourney } from "./journeySeedData";

const prisma = new PrismaClient();

// The placeholder passwords are only for a database on this machine (or CI's). Seeding any other database (Neon)
// needs SEED_ADMIN_PASSWORD, because that site is on the public internet.
const localDb = /@(localhost|127\.0\.0\.1|postgres)(:\d+)?\//.test(process.env.DATABASE_URL ?? "");
function seedPassword(name: string, placeholder: string) {
  const value = process.env[name];
  if (value) {
    if (value.length < 12) throw new Error(`${name} must be at least 12 characters`);
    return value;
  }
  if (!localDb) throw new Error(`Set ${name} (12+ characters) to seed a database that isn't local`);
  return placeholder;
}

async function main() {
  // The one administrator; everyone else joins by invite. An existing account is left as it is.
  const admin = await prisma.user.upsert({
    where: { email: "admin@dashboard.local" },
    update: {},
    create: { name: "Shiva Devisetty", profilePhotoUrl: "/avatars/shiva-crest.webp", email: "admin@dashboard.local", passwordHash: await bcrypt.hash(seedPassword("SEED_ADMIN_PASSWORD", "changeme-admin"), 10), role: "ADMIN" },
  });

  // Times are Central (CDT, UTC-5 in September), the dashboard's home zone; see DASHBOARD_TZ in prisma/demoData.ts.
  if (await prisma.calendarEvent.count({ where: { userId: admin.id } }) === 0) {
    await prisma.calendarEvent.createMany({ data: [
      { userId: admin.id, title: "Amma's birthday", startsAt: new Date("2026-09-29T18:00:00-05:00"), endsAt: new Date("2026-09-29T20:00:00-05:00"), notes: "Family dinner and cake", color: "peach", icon: "cake", category: "Family", source: "calendar", participants: ["Amma", "Admin"] },
      { userId: admin.id, title: "Morning walk", startsAt: new Date("2026-09-22T07:00:00-05:00"), endsAt: new Date("2026-09-22T07:45:00-05:00"), color: "mint", icon: "activity", repeatRule: "weekly", category: "Health", source: "calendar", reminderEnabled: true },
      { userId: admin.id, title: "Project review", startsAt: new Date("2026-09-24T15:00:00-05:00"), endsAt: new Date("2026-09-24T16:00:00-05:00"), color: "periwinkle", icon: "briefcase", category: "Work", source: "calendar", participants: ["Admin", "Team"] },
    ] });
  }

  await seedExpenses(prisma, admin.id);
  await seedJourney(prisma, admin.id);

  console.log("Seeded:", { admin: admin.email });
  if (localDb && !process.env.SEED_ADMIN_PASSWORD) console.log("Local placeholder passwords - change them after first login.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
