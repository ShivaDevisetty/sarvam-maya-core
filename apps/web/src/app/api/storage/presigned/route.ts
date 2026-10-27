import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { createPresignedStorageUpload, createPresignedStorageDownload } from "@/lib/storage";

export const runtime = "nodejs";

/**
 * POST /api/storage/presigned
 * Issues a short-lived presigned upload URL partitioned by user ID to Cloudflare R2.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const { filename, contentType, folder = "health", recordId } = body as {
      filename?: string;
      contentType?: string;
      folder?: string;
      recordId?: string;
    };

    if (!filename || typeof filename !== "string") {
      return NextResponse.json({ error: "filename is required" }, { status: 400 });
    }

    const result = await createPresignedStorageUpload({
      userId: user.id,
      folder,
      recordId,
      filename,
      contentType: contentType || "application/octet-stream",
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate presigned upload URL";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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

