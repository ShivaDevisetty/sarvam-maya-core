import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedDietPlan } from "./dietPlanData";
import { seedExpenses } from "./expenseSeedData";

const prisma = new PrismaClient();

async function main() {
  // Two accounts, both full administrators with the same access: the main admin and a backup admin.
  // They share one set of data: Admin_Backup's dataOwnerId points at Administrator. Passwords are placeholders.
  const admin = await prisma.user.upsert({
    where: { email: "admin@dashboard.local" },
    update: {},
    create: { name: "Shiva Devisetty", profilePhotoUrl: "/avatars/shiva-crest.webp", email: "admin@dashboard.local", passwordHash: await bcrypt.hash("changeme-admin", 10), role: "ADMIN" },
  });
  const backup = await prisma.user.upsert({
    where: { email: "backup_admin@dashboard.local" },
    update: {},
    create: { name: "Admin_Backup", email: "backup_admin@dashboard.local", passwordHash: await bcrypt.hash("changeme-backup", 10), role: "ADMIN", dataOwnerId: admin.id },
  });

  // Times are Central (CDT, UTC-5 in September), the dashboard's home zone; see DASHBOARD_TZ in prisma/demoData.ts.
  if (await prisma.calendarEvent.count({ where: { userId: admin.id } }) === 0) {
    await prisma.calendarEvent.createMany({ data: [
      { userId: admin.id, title: "Amma's birthday", startsAt: new Date("2026-09-29T18:00:00-05:00"), endsAt: new Date("2026-09-29T20:00:00-05:00"), notes: "Family dinner and cake", color: "peach", icon: "cake", category: "Family", source: "calendar", participants: ["Amma", "Admin"] },
      { userId: admin.id, title: "Morning walk", startsAt: new Date("2026-09-22T07:00:00-05:00"), endsAt: new Date("2026-09-22T07:45:00-05:00"), color: "mint", icon: "activity", repeatRule: "weekly", category: "Health", source: "calendar", reminderEnabled: true },
      { userId: admin.id, title: "Project review", startsAt: new Date("2026-09-24T15:00:00-05:00"), endsAt: new Date("2026-09-24T16:00:00-05:00"), color: "periwinkle", icon: "briefcase", category: "Work", source: "calendar", participants: ["Admin", "Team"] },
    ] });
  }

  await seedDietPlan(prisma, admin.id);
  await seedExpenses(prisma, admin.id);

  console.log("Seeded:", { admin: admin.email, backup: backup.email });
  console.log("Default passwords are placeholders - change them immediately after first login.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
