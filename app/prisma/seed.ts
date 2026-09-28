import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedDietPlan } from "./dietPlanData";
import { seedExpenses } from "./expenseSeedData";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash("changeme-admin", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@dashboard.local" },
    update: {},
    create: {
      name: "Admin",
      email: "admin@dashboard.local",
      passwordHash: adminPassword,
      role: "ADMIN",
    },
  });

  const userPassword = await bcrypt.hash("changeme-user1", 10);
  const user1 = await prisma.user.upsert({
    where: { email: "user1@dashboard.local" },
    update: {},
    create: {
      name: "User1",
      email: "user1@dashboard.local",
      passwordHash: userPassword,
      role: "USER",
      createdById: admin.id,
    },
  });

  // Default permissions for User1: private modules stay off,
  // shared-by-default modules (Family) get read/write.
  // Admin adjusts these later from Settings > User Management.
  const defaultPermissions: { module: string; access: "NONE" | "READ" | "READ_WRITE" }[] = [
    { module: "DASHBOARD", access: "READ" },
    { module: "FITNESS", access: "NONE" },
    { module: "CALENDAR", access: "READ_WRITE" },
    { module: "DEADLINES", access: "READ" },
    { module: "TASKS", access: "READ_WRITE" },
    { module: "NOTES", access: "NONE" },
    { module: "FILES", access: "NONE" },
    { module: "IDENTITY", access: "NONE" },
    { module: "VISA_TRACKER", access: "NONE" },
    { module: "FINANCE", access: "NONE" },
    { module: "BANKING", access: "NONE" },
    { module: "SUBSCRIPTIONS", access: "NONE" },
    { module: "BILLS", access: "READ" },
    { module: "HABITS", access: "NONE" },
    { module: "FAMILY", access: "READ_WRITE" },
    { module: "TRAVEL", access: "READ" },
    { module: "VAULT", access: "NONE" }, // Vault is never shared, ever
     { module: "SETTINGS", access: "READ_WRITE" },
  ];

  for (const perm of defaultPermissions) {
    await prisma.modulePermission.upsert({
      where: { userId_module: { userId: user1.id, module: perm.module as any } },
      update: { access: perm.access },
      create: { userId: user1.id, module: perm.module as any, access: perm.access },
    });
  }

  if (await prisma.calendarEvent.count({ where: { userId: admin.id } }) === 0) {
    await prisma.calendarEvent.createMany({ data: [
      { userId: admin.id, title: "Amma's birthday", startsAt: new Date("2026-09-29T18:00:00"), endsAt: new Date("2026-09-29T20:00:00"), notes: "Family dinner and cake", color: "peach", icon: "cake", category: "Family", source: "calendar", participants: ["Amma", "Admin"] },
      { userId: admin.id, title: "Morning walk", startsAt: new Date("2026-09-22T07:00:00"), endsAt: new Date("2026-09-22T07:45:00"), color: "mint", icon: "activity", repeatRule: "weekly", category: "Health", source: "calendar", reminderEnabled: true },
      { userId: admin.id, title: "Project review", startsAt: new Date("2026-09-24T15:00:00"), endsAt: new Date("2026-09-24T16:00:00"), color: "periwinkle", icon: "briefcase", category: "Work", source: "calendar", participants: ["Admin", "Team"] },
    ] });
  }

  await seedDietPlan(prisma, admin.id);
  await seedExpenses(prisma, admin.id);

  console.log("Seeded:", { admin: admin.email, user1: user1.email });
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
