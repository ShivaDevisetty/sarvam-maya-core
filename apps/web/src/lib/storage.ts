import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 permanent free tier storage utility (S3-compatible, 0 egress fees).
// Guarantees zero binary BLOB storage in Neon PostgreSQL.

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME || "sarvam-files";
const publicUrlBase = process.env.R2_PUBLIC_URL || "";

export function isR2StorageConfigured(): boolean {
  return Boolean(accountId && accessKeyId && secretAccessKey);
}

export function getStorageClient(): S3Client {
  if (!isR2StorageConfigured()) {
    throw new Error("Cloudflare R2 storage credentials not configured. Please set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY.");
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: accessKeyId!,
      secretAccessKey: secretAccessKey!,
    },
  });
}

/**
 * Generates an isolated, user-partitioned presigned upload URL directly to R2.
 * Partition pattern: uploads/{userId}/{folder}/{recordId}-{cleanFilename}
 */
export async function createPresignedStorageUpload({
  userId,
  folder = "health",
  recordId,
  filename,
  contentType,
  expiresIn = 300,
}: {
  userId: string;
  folder?: string;
  recordId?: string;
  filename: string;
  contentType: string;
  expiresIn?: number;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string }> {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const prefixId = recordId || Date.now().toString(36);
  const key = `uploads/${userId}/${folder}/${prefixId}-${safeFilename}`;

  if (!isR2StorageConfigured()) {
    // Graceful local fallback for development environments without active R2 keys
    return {
      uploadUrl: `/api/files/uploads`,
      key,
      publicUrl: `/api/files/preview?key=${encodeURIComponent(key)}`,
    };
  }

  const client = getStorageClient();
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  const publicUrl = publicUrlBase ? `${publicUrlBase.replace(/\/$/, "")}/${key}` : uploadUrl.split("?")[0];

  return {
    uploadUrl,
    key,
    publicUrl,
  };
}

/**
 * Generates an authenticated presigned read URL ensuring user isolation.
 */
export async function createPresignedStorageDownload({
  userId,
  key,
  expiresIn = 3600,
}: {
  userId: string;
  key: string;
  expiresIn?: number;
}): Promise<{ downloadUrl: string }> {
  // Strict user isolation check
  const userPrefix = `uploads/${userId}/`;
  if (!key.startsWith(userPrefix)) {
    throw new Error("Access denied: You do not own this storage object.");
  }

  if (!isR2StorageConfigured()) {
    return { downloadUrl: `/api/files/download?key=${encodeURIComponent(key)}` };
  }

  const client = getStorageClient();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  const downloadUrl = await getSignedUrl(client, command, { expiresIn });
  return { downloadUrl };
}

/**
 * Removes everything an account uploaded to R2, when it is deleted. Listing returns at most 1,000 keys at a time, and
 * each page is deleted before the next is read, so asking again from the start always finds what is left.
 */
export async function deleteUserUploads(userId: string) {
  if (!isR2StorageConfigured()) return;
  const client = getStorageClient();
  for (;;) {
    const { Contents } = await client.send(new ListObjectsV2Command({ Bucket: bucketName, Prefix: `uploads/${userId}/` }));
    if (!Contents?.length) return;
    await client.send(new DeleteObjectsCommand({ Bucket: bucketName, Delete: { Objects: Contents.map(({ Key }) => ({ Key })) } }));
  }
}

