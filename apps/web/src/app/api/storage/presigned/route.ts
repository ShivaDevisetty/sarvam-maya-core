import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { createPresignedStorageDownload } from "@/lib/storage";

export const runtime = "nodejs";

// Nothing is uploaded to the host's R2 bucket any more: every account's files go to its own Google Drive (ADR 0011,
// 0012). This only reads what an account put in R2 before 2026-11-06.

/**
 * GET /api/storage/presigned?key=<key>
 * Returns an authenticated presigned download URL, validating user isolation.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const key = req.nextUrl.searchParams.get("key");
    if (!key) {
      return NextResponse.json({ error: "key parameter is required" }, { status: 400 });
    }

    const result = await createPresignedStorageDownload({
      userId: user.id,
      key,
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate presigned download URL";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
