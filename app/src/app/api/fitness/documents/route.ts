import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HEALTH_DOC_TYPES } from "@/lib/fitnessSections";
import { bad } from "@/lib/bankingServer";
import { uploadProblem } from "@/lib/fileStore";
import { notTrashed, saveModuleFile } from "@/lib/moduleDocs";
import { FITNESS_FOLDER } from "@/lib/fitnessLog";
import { adoptLegacyHealthDocs, getFitnessUser, logFitness, ownsFitnessRef } from "@/lib/fitnessApi";

export const runtime = "nodejs";

// Fitness reports, DEXA files and diet plans: the file itself is saved in Files › Fitness (like My IDs proofs) and a
// health_documents row keeps its type, title, date and owner ("dexa:<id>", "diet:<id>").
const MAX_BYTES = 25 * 1024 * 1024;
// No html, svg or scripts: these are only ever served back as downloads.
const ALLOWED = /\.(pdf|png|jpe?g|gif|webp|heic|docx?|xlsx?|csv|txt|zip)$/i;

const publicFields = { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileId: true, fileName: true, sizeBytes: true, mimeType: true, notes: true, createdAt: true } as const;

// GET /api/fitness/documents[?ownerRef=<section>:<id>] - newest first; files in the Trash are left out
export async function GET(req: NextRequest) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  await adoptLegacyHealthDocs(auth.userId!);
  const ownerRef = req.nextUrl.searchParams.get("ownerRef");
  const docs = await prisma.healthDocument.findMany({
    where: { userId: auth.userId, ...(ownerRef ? { ownerRef } : {}), ...notTrashed },
    orderBy: { createdAt: "desc" }, select: publicFields,
  });
  return NextResponse.json(docs);
}

// POST /api/fitness/documents (multipart: file, docType, title, docDate?, ownerRef?, notes?)
export async function POST(req: NextRequest) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File) || file.size === 0) return bad("Choose a file");
  if (file.size > MAX_BYTES) return bad("File is larger than 25 MB", 413);
  const problem = await uploadProblem([file]);
  if (problem) return bad(problem, 413);
  if (!ALLOWED.test(file.name)) return bad("Allowed types: PDF, images, Word, Excel, CSV, text, ZIP");

  const text = (key: string, max: number) => { const value = form.get(key); return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null; };
  const docType = text("docType", 40) ?? "other";
  if (!HEALTH_DOC_TYPES.some((type) => type.value === docType)) return bad("Unknown document type");
  const title = text("title", 120) ?? file.name.slice(0, 120);
  const dateText = text("docDate", 10);
  const docDate = dateText ? new Date(dateText) : null;
  if (dateText && (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || Number.isNaN(docDate!.getTime()))) return bad("Document date is not valid");

  const ownerRef = text("ownerRef", 80);
  if (ownerRef && !(await ownsFitnessRef(userId, ownerRef))) return bad("That record does not exist");

  const saved = await saveModuleFile(userId, file, FITNESS_FOLDER);
  const doc = await prisma.healthDocument.create({
    data: { userId, docType, title, docDate, ownerRef, fileId: saved.id, fileName: file.name.slice(0, 200), providerPath: saved.providerPath, sizeBytes: saved.sizeBytes, mimeType: saved.mimeType, notes: text("notes", 500) },
    select: publicFields,
  });
  await logFitness(userId, "created", doc.id, `Uploaded document ${title}`);
  return NextResponse.json(doc, { status: 201 });
}
