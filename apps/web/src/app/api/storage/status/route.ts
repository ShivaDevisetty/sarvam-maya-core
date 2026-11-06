import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { json } from "@/lib/storage/guard";
import { storageStatus } from "@/lib/storage/googleDrive";

// GET /api/storage/status -> { connected, provider: "google_drive" | null, email? } for the signed-in account's own
// storage (ADR 0011). Read by /account, Settings and the phone app; never carries a token.
export async function GET() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return json({ error: "Unauthorized" }, 401);
  return json(await storageStatus(user.id));
}
