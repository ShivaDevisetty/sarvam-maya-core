import { json, storageUser } from "@/lib/storage/guard";
import { moduleUsage } from "@/lib/storage/usage";

// GET /api/storage/overview -> space per module.
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  return json({ modules: await moduleUsage() });
}
