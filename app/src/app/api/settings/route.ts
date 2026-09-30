import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ICON_THEME_IDS } from "@/components/icons/iconThemes";
import { PALETTE_IDS, THEME_PREFS, isHexColor } from "@/theme/palettes";

const notificationModules = ["DEADLINES", "BILLS", "HABITS", "FAMILY", "TRAVEL"] as const;

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  const allowed = await canAccessModule(user.id, user.role, "SETTINGS", needsWrite);
  return allowed ? user : null;
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [profile, notifications, activity, sessions, users] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, email: true, phoneNumber: true, profilePhotoUrl: true, nickname: true, role: true, timezone: true, country: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, iconTheme: true, twoFactorOn: true, createdAt: true, updatedAt: true, pinHash: true } }),
    prisma.notificationPreference.findMany({ where: { userId: user.id, module: { in: [...notificationModules] } }, orderBy: { module: "asc" } }),
    prisma.activityLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.session.findMany({ where: { userId: user.id }, orderBy: { lastActiveAt: "desc" }, take: 10, select: { id: true, device: true, lastActiveAt: true, createdAt: true, expiresAt: true } }),
    user.role === "ADMIN" ? prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, createdAt: true, updatedAt: true } }) : Promise.resolve([]),
  ]);

  // pinHash is only used to derive hasPin; never send the hash to the browser.
  const safeProfile = profile ? (({ pinHash, ...rest }) => ({ ...rest, hasPin: Boolean(pinHash) }))(profile) : null;

  return NextResponse.json({ profile: safeProfile, notifications, activity, sessions, users, notificationModules });
}

export async function PATCH(request: NextRequest) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  // Theme and palette paint the whole app, so an unknown value is rejected rather than stored.
  if ("palette" in body && !PALETTE_IDS.includes(body.palette)) return NextResponse.json({ error: `palette must be one of: ${PALETTE_IDS.join(", ")}` }, { status: 400 });
  if ("theme" in body && !(THEME_PREFS as unknown[]).includes(body.theme)) return NextResponse.json({ error: `theme must be one of: ${THEME_PREFS.join(", ")}` }, { status: 400 });
  if ("accentColor" in body && body.accentColor !== null && !isHexColor(body.accentColor)) return NextResponse.json({ error: "accentColor must be #rrggbb, or null for the palette's own accent" }, { status: 400 });
  const profile = await prisma.user.update({ where: { id: user.id }, data: {
    ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
    ...(typeof body.nickname === "string" ? { nickname: body.nickname.trim() || null } : {}),
    ...(typeof body.phoneNumber === "string" ? { phoneNumber: body.phoneNumber.trim() || null } : {}),
    ...(typeof body.profilePhotoUrl === "string" ? { profilePhotoUrl: body.profilePhotoUrl.trim() || null } : {}),
    ...(typeof body.country === "string" ? { country: body.country.trim() || null } : {}),
    ...(typeof body.timezone === "string" ? { timezone: body.timezone } : {}),
    ...(typeof body.currency === "string" ? { currency: body.currency } : {}),
    ...(typeof body.dateFormat === "string" ? { dateFormat: body.dateFormat } : {}),
    ...(typeof body.timeFormat === "string" ? { timeFormat: body.timeFormat } : {}),
    ...("theme" in body ? { theme: body.theme } : {}),
    ...("palette" in body ? { palette: body.palette } : {}),
    ...("accentColor" in body ? { accentColor: body.accentColor === null ? null : body.accentColor.toUpperCase() } : {}),
    ...(typeof body.iconTheme === "string" && (ICON_THEME_IDS as readonly string[]).includes(body.iconTheme) ? { iconTheme: body.iconTheme } : {}),
    ...(typeof body.language === "string" ? { language: body.language } : {}),
    ...(typeof body.twoFactorOn === "boolean" ? { twoFactorOn: body.twoFactorOn } : {}),
  }, select: { id: true, name: true, email: true, nickname: true, phoneNumber: true, country: true, timezone: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, iconTheme: true, twoFactorOn: true } });

  if (Array.isArray(body.notifications)) {
    for (const notification of body.notifications) {
      if (!notificationModules.includes(notification.module)) continue;
      await prisma.notificationPreference.upsert({ where: { userId_module: { userId: user.id, module: notification.module } }, update: { enabled: Boolean(notification.enabled), timingHours: Number(notification.timingHours) || 24, quietHoursStart: notification.quietHoursStart || null, quietHoursEnd: notification.quietHoursEnd || null }, create: { userId: user.id, module: notification.module, enabled: Boolean(notification.enabled), timingHours: Number(notification.timingHours) || 24, quietHoursStart: notification.quietHoursStart || null, quietHoursEnd: notification.quietHoursEnd || null } });
    }
  }

  await prisma.activityLog.create({ data: { userId: user.id, module: "SETTINGS", action: "updated", summary: "Updated account settings" } });
  return NextResponse.json(profile);
}
