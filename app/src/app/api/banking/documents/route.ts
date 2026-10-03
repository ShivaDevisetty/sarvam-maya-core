import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DOC_TYPES } from "@/lib/bankingSections";
import { bad, getBankingUser, ownsRef } from "@/lib/bankingServer";
import { uploadProblem } from "@/lib/fileStore";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { adoptLegacyDocs, notTrashed, saveModuleFile } from "@/lib/moduleDocs";

export const runtime = "nodejs";

const MAX_BYTES = 25 * 1024 * 1024;
// No html, svg or scripts: these are only ever served back as downloads.
const ALLOWED = /\.(pdf|png|jpe?g|gif|webp|heic|docx?|xlsx?|csv|txt|zip)$/i;

const publicFields = { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileId: true, fileName: true, sizeBytes: true, mimeType: true, notes: true, createdAt: true } as const;

// GET /api/banking/documents[?ownerRef=<section>:<id>] - newest first
export async function GET(req: NextRequest) {
  const auth = await getBankingUser();
  if (auth.error) return auth.error;

  // The file lives in Files › Documents › Net Worth; documents whose file is in the Trash are left out.
  await adoptLegacyDocs("financialDocument", auth.userId!, MODULE_FOLDERS.banking);
  const ownerRef = req.nextUrl.searchParams.get("ownerRef");
  const docs = await prisma.financialDocument.findMany({
    where: { userId: auth.userId, ...(ownerRef ? { ownerRef } : {}), ...notTrashed },
    orderBy: { createdAt: "desc" },
    select: publicFields,
  });
  return NextResponse.json(docs);
}

// POST /api/banking/documents (multipart: file, docType, title, docDate?, ownerRef?, notes?)
export async function POST(req: NextRequest) {
  const auth = await getBankingUser(true);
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
  if (!DOC_TYPES.some((type) => type.value === docType)) return bad("Unknown document type");
  const title = text("title", 120) ?? file.name.slice(0, 120);
  const dateText = text("docDate", 10);
  const docDate = dateText ? new Date(dateText) : null;
  if (dateText && (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || Number.isNaN(docDate!.getTime()))) return bad("Document date is not valid");

  const ownerRef = text("ownerRef", 80);
  if (ownerRef) {
    const [section, id] = ownerRef.split(":");
    const ok = section === "transactions" ? Boolean(await prisma.transaction.findFirst({ where: { id, userId }, select: { id: true } })) : await ownsRef(userId, ownerRef);
    if (!ok) return bad("That record does not exist");
  }

  const saved = await saveModuleFile(userId, file, MODULE_FOLDERS.banking);
  const doc = await prisma.financialDocument.create({
    data: { userId, docType, title, docDate, ownerRef, fileId: saved.id, fileName: file.name.slice(0, 200), providerPath: saved.providerPath, sizeBytes: saved.sizeBytes, mimeType: saved.mimeType, notes: text("notes", 500) },
    select: publicFields,
  });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "created", entityId: doc.id, summary: `Uploaded document ${title}` } });
  return NextResponse.json(doc, { status: 201 });
}
