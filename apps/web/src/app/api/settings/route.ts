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

const notificationModules = ["DEADLINES", "BILLS", "FAMILY", "TRAVEL"] as const;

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

  const [profile, notifications, activity, sessions, users] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, email: true, phoneNumber: true, profilePhotoUrl: true, brandPhotoUrl: true, buddyOutfit: true, nickname: true, role: true, timezone: true, country: true, currency: true, dateFormat: true, timeFormat: true, theme: true, palette: true, accentColor: true, language: true, iconTheme: true, twoFactorOn: true, createdAt: true, updatedAt: true, pinHash: true } }),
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
  for (const key of ["profilePhotoUrl", "brandPhotoUrl"] as const) {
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
  const profile = await prisma.user.update({ where: { id: user.id }, data: {
    ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
    ...(typeof body.nickname === "string" ? { nickname: body.nickname.trim() || null } : {}),
    ...(typeof body.phoneNumber === "string" ? { phoneNumber: body.phoneNumber.trim() || null } : {}),
    ...(typeof body.profilePhotoUrl === "string" ? { profilePhotoUrl: body.profilePhotoUrl.trim() || null } : {}),
    ...(typeof body.brandPhotoUrl === "string" ? { brandPhotoUrl: body.brandPhotoUrl.trim() || null } : {}),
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
