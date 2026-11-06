import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAuthorizedUser } from "@/lib/auth";

// Shared by the /api/profile/journey routes. My Journey is the admin's and every member's own (memberCanOpen in
// lib/admins.ts): records are scoped to the signed-in account's data owner.
export async function journeyUser() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAuthorizedUser(user.role) ? dataOwnerOf(user.id) : null;
}

// An attached certificate, blueprint or photo: uploaded first to the owner's own Drive (lib/uploadClient.ts,
// Files › Records › Journey) and claimed by its fileId.
export const ATTACHMENT_RULES = { allowed: /\.(pdf|png|jpe?g|gif|webp|heic|docx?|txt)$/i, maxBytes: 25 * 1024 * 1024, typesText: "PDF, images, Word or text" };

// The milestone as the web page and the Flutter app see it.
export const MILESTONE_SELECT = {
  id: true, title: true, category: true, subCategory: true, year: true, status: true, institutionOrOrg: true, location: true, description: true,
  metrics: true, skillsOrTags: true, driveFileId: true, driveFileName: true, realmCoordinates: true, sortOrder: true, createdAt: true, updatedAt: true,
} as const;
