import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { getSettings, publicSettings, readSettingsPatch } from "@/lib/storage/settings";

// GET /api/storage/settings, PATCH { any of the fields } -> uploads and trash.
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  return json({ settings: publicSettings(await getSettings()) });
}

export async function PATCH(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const patch = readSettingsPatch(await request.json().catch(() => ({})));
  if (typeof patch === "string") return json({ error: patch }, 400);
  await getSettings();
  const settings = await prisma.storageSettings.update({ where: { id: 1 }, data: patch as object });
  await audit(auth.userId, "data-storage", "settings.update", null, { fields: Object.keys(patch) });
  return json({ settings: publicSettings(settings) });
}
