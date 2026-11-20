import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { kindOf } from "@/lib/fileKinds";
import { FRAME_FRAGMENT } from "@/lib/photoFrame";
import { OUTFIT_IDS } from "@/lib/buddyOutfits";
import { prisma } from "@/lib/prisma";
import { ICON_THEME_IDS } from "@/components/icons/iconThemes";
import { PALETTE_IDS, THEME_PREFS, isHexColor } from "@/theme/palettes";
import { CURRENCIES, DATE_FORMATS, TIME_FORMATS } from "@/lib/display";
import { REMINDER_HOURS, REMINDER_MODES, isReminderHour, isReminderMode } from "@/lib/txReminder";
import { PAID_DATES, isPaidDate } from "@/lib/autoPay";

const notificationModules = ["DEADLINES", "BILLS", "TRAVEL"] as const;

async function getUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  const allowed = isAdmin(user.role);
  return allowed ? user : null;
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [profile, notifications, activity, users] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, email: true, phoneNumber: true, profilePhotoUrl: true, buddyOutfit: true, nickname: true, role: true, timezone: true, country: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, iconTheme: true, createdAt: true, updatedAt: true, txReminder: true, txReminderMode: true, txReminderHour: true, autoPay: true, autoPayRepeating: true, autoPaySubscriptions: true, autoPayOneOff: true, autoPayDate: true, autoPayAccountId: true, autoPaySince: true, notifyIdExpiry: true, notifyTaskReminders: true } }),
    prisma.notificationPreference.findMany({ where: { userId: user.id, module: { in: [...notificationModules] } }, orderBy: { module: "asc" } }),
    prisma.activityLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true, email: true, role: true, createdAt: true, updatedAt: true } }),
  ]);

  return NextResponse.json({ profile, notifications, activity, users, notificationModules });
}

export async function PATCH(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  // Theme and colour style paint the whole app, so an unknown value is rejected rather than stored.
  if ("palette" in body && !(PALETTE_IDS as readonly unknown[]).includes(body.palette)) return NextResponse.json({ error: `palette must be one of: ${PALETTE_IDS.join(", ")}` }, { status: 400 });
  if ("theme" in body && !(THEME_PREFS as unknown[]).includes(body.theme)) return NextResponse.json({ error: `theme must be one of: ${THEME_PREFS.join(", ")}` }, { status: 400 });
  if ("accentColor" in body && body.accentColor !== null && !isHexColor(body.accentColor)) return NextResponse.json({ error: "accentColor must be #rrggbb, or null for the default accent" }, { status: 400 });
  // Profile and sidebar-badge photos: one of this account's own Files › Photos (/api/files/<id>?inline=1), a built-in
  // avatar, or empty.
  for (const key of ["profilePhotoUrl"] as const) {
    if (typeof body[key] !== "string" || !body[key].trim()) continue;
    const [url, fragment] = body[key].trim().split(/(?=#)/);
    if (fragment && !FRAME_FRAGMENT.test(fragment)) return NextResponse.json({ error: "Invalid photo adjustment" }, { status: 400 });
    const fileId = url.match(/^\/api\/files\/([A-Za-z0-9_-]{4,64})\?inline=1$/)?.[1]; // cuid or demo_ ids
    if (fileId) {
      const file = await prisma.fileRecord.findFirst({ where: { id: fileId, userId: await dataOwnerOf(user.id), deletedAt: null } });
      if (!file || kindOf(file.fileName, file.mimeType) !== "PHOTO") return NextResponse.json({ error: "Choose a photo from Files › Photos" }, { status: 400 });
    } else if (!/^\/avatars\/[\w.-]+\.(webp|png|jpe?g)$/.test(url)) return NextResponse.json({ error: "Choose a photo from Files › Photos" }, { status: 400 });
  }
  if ("buddyOutfit" in body && body.buddyOutfit !== null && !OUTFIT_IDS.includes(body.buddyOutfit)) return NextResponse.json({ error: "Unknown buddy outfit" }, { status: 400 });
  // Cashflow's transaction reminder (lib/txReminder.ts): only the modes and evening hours the schedule covers.
  if ("txReminderMode" in body && !isReminderMode(body.txReminderMode)) return NextResponse.json({ error: `txReminderMode must be one of: ${REMINDER_MODES.join(", ")}` }, { status: 400 });
  if ("txReminderHour" in body && !isReminderHour(body.txReminderHour)) return NextResponse.json({ error: `txReminderHour must be one of: ${REMINDER_HOURS.join(", ")}` }, { status: 400 });
  // Auto Pay (Settings › More; lib/autoPay.ts): "Pay from" must be one of this account's own Cashflow accounts.
  if ("autoPayDate" in body && !isPaidDate(body.autoPayDate)) return NextResponse.json({ error: `autoPayDate must be one of: ${PAID_DATES.join(", ")}` }, { status: 400 });
  if ("autoPayAccountId" in body && body.autoPayAccountId !== null) {
    const owned = typeof body.autoPayAccountId === "string" && (await prisma.expenseAccount.findFirst({ where: { id: body.autoPayAccountId, userId: await dataOwnerOf(user.id), archived: false }, select: { id: true } }));
    if (!owned) return NextResponse.json({ error: "Choose one of your Cashflow accounts to pay from" }, { status: 400 });
  }
  const profile = await prisma.user.update({ where: { id: user.id }, data: {
    ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
    ...(typeof body.nickname === "string" ? { nickname: body.nickname.trim() || null } : {}),
    ...(typeof body.phoneNumber === "string" ? { phoneNumber: body.phoneNumber.trim() || null } : {}),
    ...(typeof body.profilePhotoUrl === "string" ? { profilePhotoUrl: body.profilePhotoUrl.trim() || null } : {}),
    ...("buddyOutfit" in body ? { buddyOutfit: body.buddyOutfit } : {}),
    ...(typeof body.country === "string" ? { country: body.country.trim() || null } : {}),
    ...(typeof body.timezone === "string" ? { timezone: body.timezone } : {}),
    // Only the choices Settings offers (lib/display.ts): every page formats with them.
    ...((CURRENCIES as readonly unknown[]).includes(body.currency) ? { currency: body.currency } : {}),
    ...((DATE_FORMATS as readonly unknown[]).includes(body.dateFormat) ? { dateFormat: body.dateFormat } : {}),
    ...((TIME_FORMATS as readonly unknown[]).includes(body.timeFormat) ? { timeFormat: body.timeFormat } : {}),
    ...("theme" in body ? { theme: body.theme } : {}),
    ...("palette" in body ? { palette: body.palette } : {}),
    ...("accentColor" in body ? { accentColor: body.accentColor === null ? null : body.accentColor.toUpperCase() } : {}),
    ...(typeof body.iconTheme === "string" && (ICON_THEME_IDS as readonly string[]).includes(body.iconTheme) ? { iconTheme: body.iconTheme } : {}),
    ...(typeof body.language === "string" ? { language: body.language } : {}),
    ...(typeof body.txReminder === "boolean" ? { txReminder: body.txReminder } : {}),
    ...("txReminderMode" in body ? { txReminderMode: body.txReminderMode } : {}),
    ...("txReminderHour" in body ? { txReminderHour: body.txReminderHour } : {}),
    ...(typeof body.autoPay === "boolean" ? { autoPay: body.autoPay, ...(body.autoPay && !(await prisma.user.findUnique({ where: { id: user.id }, select: { autoPay: true } }))?.autoPay ? { autoPaySince: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`) } : {}) } : {}),
    ...(typeof body.autoPayRepeating === "boolean" ? { autoPayRepeating: body.autoPayRepeating } : {}),
    ...(typeof body.autoPaySubscriptions === "boolean" ? { autoPaySubscriptions: body.autoPaySubscriptions } : {}),
    ...(typeof body.autoPayOneOff === "boolean" ? { autoPayOneOff: body.autoPayOneOff } : {}),
    ...("autoPayDate" in body ? { autoPayDate: body.autoPayDate } : {}),
    ...("autoPayAccountId" in body ? { autoPayAccountId: body.autoPayAccountId } : {}),
    // Other modules' alerts (Settings › Notifications): the daily job and the evening reminder runs read them.
    ...(typeof body.notifyIdExpiry === "boolean" ? { notifyIdExpiry: body.notifyIdExpiry } : {}),
    ...(typeof body.notifyTaskReminders === "boolean" ? { notifyTaskReminders: body.notifyTaskReminders } : {}),
  }, select: { id: true, name: true, email: true, nickname: true, phoneNumber: true, country: true, timezone: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, iconTheme: true } });

  if (Array.isArray(body.notifications)) {
    for (const notification of body.notifications) {
      if (!notificationModules.includes(notification.module)) continue;
      await prisma.notificationPreference.upsert({ where: { userId_module: { userId: user.id, module: notification.module } }, update: { enabled: Boolean(notification.enabled), timingHours: Number(notification.timingHours) || 24, quietHoursStart: notification.quietHoursStart || null, quietHoursEnd: notification.quietHoursEnd || null }, create: { userId: user.id, module: notification.module, enabled: Boolean(notification.enabled), timingHours: Number(notification.timingHours) || 24, quietHoursStart: notification.quietHoursStart || null, quietHoursEnd: notification.quietHoursEnd || null } });
    }
  }

  await prisma.activityLog.create({ data: { userId: user.id, module: "SETTINGS", action: "updated", summary: "Updated account settings" } });
  return NextResponse.json(profile);
}
