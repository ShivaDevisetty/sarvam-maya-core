import { NextResponse } from "next/server";
import { json, logVault, secretGate, vaultError, vaultUser } from "@/lib/vault/guard";

const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain; charset=utf-8" };

// POST /api/vault/accounts/:id/attachment/open { attachmentId, reason, note?, viewPassword } -> the attachment's
// bytes streamed straight from bw serve to the browser; nothing is written to disk here.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const attachmentId = typeof body.attachmentId === "string" ? body.attachmentId : "";
  if (!attachmentId) return json({ error: "Which file?" }, 400);
  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;
  try {
    const att = (await auth.bw.item(id)).attachments?.find((a) => a.id === attachmentId);
    if (!att) return json({ error: "File not found" }, 404);
    const res = await auth.bw.attachment(id, attachmentId);
    await logVault(auth.userId, id, "open-file", gate.reason, gate.note);
    const ext = /\.(\w+)$/.exec(att.fileName)?.[1]?.toLowerCase() ?? "";
    return new Response(res.body, {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(att.fileName)}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return vaultError(e);
  }
}
