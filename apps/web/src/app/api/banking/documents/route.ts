import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DOC_TYPES } from "@/lib/bankingSections";
import { bad, getBankingUser, ownsRef } from "@/lib/bankingServer";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { claimModuleFile, notTrashed } from "@/lib/moduleDocs";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

// No html, svg or scripts: these are only ever served back as downloads.
const RULES = { allowed: /\.(pdf|png|jpe?g|gif|webp|heic|docx?|xlsx?|csv|txt|zip)$/i, maxBytes: 25 * 1024 * 1024, typesText: "PDF, images, Word, Excel, CSV, text, ZIP" };

const publicFields = { id: true, docType: true, title: true, docDate: true, ownerRef: true, fileId: true, fileName: true, sizeBytes: true, mimeType: true, notes: true, createdAt: true } as const;

// GET /api/banking/documents[?ownerRef=<section>:<id>] - newest first
export async function GET(req: NextRequest) {
  const auth = await getBankingUser();
  if (auth.error) return auth.error;

  // The file lives in Files › Documents › Net Worth; documents whose file is in the Trash are left out.
  const ownerRef = req.nextUrl.searchParams.get("ownerRef");
  const docs = await prisma.financialDocument.findMany({
    where: { userId: auth.userId, ...(ownerRef ? { ownerRef } : {}), ...notTrashed },
    orderBy: { createdAt: "desc" },
    select: publicFields,
  });
  return NextResponse.json(docs);
}

// POST /api/banking/documents (multipart: fileId, docType, title, docDate?, ownerRef?, notes?). The file is uploaded
// to Files › Documents › Net Worth first (lib/uploadClient.ts); this links it.
export async function POST(req: NextRequest) {
  const auth = await getBankingUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const form = await req.formData().catch(() => null);
  if (!form) return bad("Choose a file");
  const claimed = await claimModuleFile(userId, form.get("fileId"), MODULE_FOLDERS.banking, RULES);
  if (!claimed.file) return bad(claimed.error);
  const saved = claimed.file;
  // The file was uploaded only for this document: a rejected document sends it to the Trash.
  const reject = async (message: string) => { await moveToTrash([saved.id]); return bad(message); };

  const text = (key: string, max: number) => { const value = form.get(key); return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null; };
  const docType = text("docType", 40) ?? "other";
  if (!DOC_TYPES.some((type) => type.value === docType)) return reject("Unknown document type");
  const dateText = text("docDate", 10);
  const docDate = dateText ? new Date(dateText) : null;
  if (dateText && (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || Number.isNaN(docDate!.getTime()))) return reject("Document date is not valid");

  const ownerRef = text("ownerRef", 80);
  if (ownerRef) {
    const [section, id] = ownerRef.split(":");
    const ok = section === "transactions" ? Boolean(await prisma.expenseTransaction.findFirst({ where: { id, userId }, select: { id: true } })) : await ownsRef(userId, ownerRef);
    if (!ok) return reject("That record does not exist");
  }

  const title = text("title", 120) ?? saved.fileName.slice(0, 120);
  const doc = await prisma.financialDocument.create({
    data: { userId, docType, title, docDate, ownerRef, fileId: saved.id, fileName: saved.fileName.slice(0, 200), providerPath: saved.providerPath, sizeBytes: saved.sizeBytes, mimeType: saved.mimeType, notes: text("notes", 500) },
    select: publicFields,
  });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "created", entityId: doc.id, summary: `Uploaded document ${title}` } });
  return NextResponse.json(doc, { status: 201 });
}
