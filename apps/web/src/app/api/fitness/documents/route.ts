import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HEALTH_DOC_TYPES } from "@/lib/fitnessSections";
import { bad } from "@/lib/bankingServer";
import { claimModuleFile, notTrashed } from "@/lib/moduleDocs";
import { moveToTrash } from "@/lib/storage/trash";
import { FITNESS_FOLDER } from "@/lib/fitnessLog";
import { getFitnessUser, logFitness, ownsFitnessRef } from "@/lib/fitnessApi";
import { checkHealthQuota } from "@/lib/quotas";

export const runtime = "nodejs";

// Fitness reports, DEXA files and diet plans: the file itself is saved in Files › Fitness (like My IDs proofs) and a
// health_documents row keeps its type, title, date and owner ("dexa:<id>", "diet:<id>").
// No html, svg or scripts: these are only ever served back as downloads.
const RULES = { allowed: /\.(pdf|png|jpe?g|gif|webp|heic|docx?|xlsx?|csv|txt|zip)$/i, maxBytes: 25 * 1024 * 1024, typesText: "PDF, images, Word, Excel, CSV, text, ZIP" };

const publicFields = { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileId: true, fileName: true, sizeBytes: true, mimeType: true, notes: true, createdAt: true } as const;

// GET /api/fitness/documents[?ownerRef=<section>:<id>] - newest first; files in the Trash are left out
export async function GET(req: NextRequest) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const ownerRef = req.nextUrl.searchParams.get("ownerRef");
  const docs = await prisma.healthDocument.findMany({
    where: { userId: auth.userId, ...(ownerRef ? { ownerRef } : {}), ...notTrashed },
    orderBy: { createdAt: "desc" }, select: publicFields,
  });
  return NextResponse.json(docs);
}

// POST /api/fitness/documents (multipart: fileId, docType, title, docDate?, ownerRef?, notes?). The file is uploaded
// to Files › Fitness first (lib/uploadClient.ts); this links it.
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const quota = await checkHealthQuota(userId);
  if (!quota.allowed) return bad(quota.error, 403);

  const form = await req.formData().catch(() => null);
  if (!form) return bad("Choose a file");

  const text = (key: string, max: number) => { const value = form.get(key); return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null; };
  const providerPath = text("providerPath", 500);

  let fileData: { id: string | null; fileName: string; providerPath: string; sizeBytes: number; mimeType: string };

  if (providerPath && providerPath.startsWith(`uploads/${userId}/`)) {
    // Direct presigned upload to R2 / S3
    fileData = {
      id: null,
      fileName: (text("fileName", 200) || "document.pdf").slice(0, 200),
      providerPath,
      sizeBytes: Number(form.get("sizeBytes")) || 0,
      mimeType: text("mimeType", 100) || "application/octet-stream",
    };
  } else {
    // Standard Files-backed upload
    const claimed = await claimModuleFile(userId, form.get("fileId"), FITNESS_FOLDER, RULES);
    if (!claimed.file) return bad(claimed.error);
    const saved = claimed.file;
    fileData = {
      id: saved.id,
      fileName: saved.fileName.slice(0, 200),
      providerPath: saved.providerPath,
      sizeBytes: saved.sizeBytes,
      mimeType: saved.mimeType,
    };
  }

  // The file was uploaded only for this document: a rejected document sends it to the Trash if fileId exists.
  const reject = async (message: string) => {
    if (fileData.id) await moveToTrash([fileData.id]);
    return bad(message);
  };

  const docType = text("docType", 40) ?? "other";
  if (!HEALTH_DOC_TYPES.some((type) => type.value === docType)) return reject("Unknown document type");
  const title = text("title", 120) ?? fileData.fileName.slice(0, 120);
  const dateText = text("docDate", 10);
  const docDate = dateText ? new Date(dateText) : null;
  if (dateText && (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || Number.isNaN(docDate!.getTime()))) return reject("Document date is not valid");

  const ownerRef = text("ownerRef", 80);
  if (ownerRef && !(await ownsFitnessRef(userId, ownerRef))) return reject("That record does not exist");

  const doc = await prisma.healthDocument.create({
    data: {
      userId,
      docType,
      title,
      docDate,
      ownerRef,
      fileId: fileData.id,
      fileName: fileData.fileName,
      providerPath: fileData.providerPath,
      sizeBytes: fileData.sizeBytes,
      mimeType: fileData.mimeType,
      notes: text("notes", 500),
    },
    select: publicFields,
  });
  await logFitness(userId, "created", doc.id, `Uploaded document ${title}`);
  return NextResponse.json(doc, { status: 201 });
}
