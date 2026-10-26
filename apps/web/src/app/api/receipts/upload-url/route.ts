import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { randomUUID } from "node:crypto";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { createPresignedUploadUrl, isR2Configured } from "@/lib/r2";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" } | undefined;
  if (!user || !isAdmin(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ownerId = await dataOwnerOf(user.id);
  const body = await req.json().catch(() => ({}));
  const filename = typeof body.filename === "string" ? body.filename : "receipt.webp";
  const contentType = typeof body.contentType === "string" ? body.contentType : "image/webp";

  const ext = filename.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "webp";
  const key = `receipts/${ownerId}/${Date.now()}-${randomUUID()}.${ext}`;

  if (!isR2Configured()) {
    // If Cloudflare R2 is not configured yet in .env, return direct upload endpoint fallback
    return NextResponse.json({
      configured: false,
      uploadUrl: `/api/files/uploads`,
      publicUrl: `/api/files/uploads`,
      key,
      message: "R2 credentials not configured. Configure R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY to enable direct S3 uploads.",
    });
  }

  try {
    const result = await createPresignedUploadUrl({
      key,
      contentType,
      expiresIn: 300,
    });

    return NextResponse.json({
      configured: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create pre-signed URL" },
      { status: 500 }
    );
  }
}

