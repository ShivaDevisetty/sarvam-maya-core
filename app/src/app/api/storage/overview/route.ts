import { allDrives } from "@/lib/drives";
import { json, storageUser } from "@/lib/storage/guard";
import { moduleUsage } from "@/lib/storage/usage";

// GET /api/storage/overview -> each disk's usage and health, and space per module.
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [drives, modules] = await Promise.all([allDrives(), moduleUsage()]);
  return json({ drives, modules });
}
