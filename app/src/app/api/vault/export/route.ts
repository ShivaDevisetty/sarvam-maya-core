import { audit } from "@/lib/audit";
import { mailConfigured, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { putBytes } from "@/lib/storage/backends";
import { getSettings } from "@/lib/storage/settings";
import { orgContext, rows } from "@/lib/vault/data";
import { buildExport, exportDue, exportName, lastExport } from "@/lib/vault/export";
import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";
import { checkViewPassword } from "@/lib/vault/secrets";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/vault/export -> is it due, when was the last one, and where it can be sent.
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const [s, last, due, backends] = await Promise.all([getSettings(), lastExport(), exportDue(), prisma.storageBackend.findMany({ select: { id: true, name: true, kind: true } })]);
  return json({ due, last: last ? { at: last.createdAt, by: last.user.name } : null, mailConfigured: mailConfigured(), email: s.vaultExportEmail, backendId: s.vaultExportBackendId, backends });
}

// POST /api/vault/export { viewPassword, email?: address, backendId? } -> the monthly export as a locked .xlsx
// (download), also emailed and/or saved to a backend when asked. The view password locks the file.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" && body.email.trim() ? body.email.trim() : null;
  const backendId = typeof body.backendId === "string" && body.backendId ? body.backendId : null;
  if (email && !EMAIL.test(email)) return json({ error: "That email address doesn't look right" }, 400);
  if (email && !mailConfigured()) return json({ error: "Email isn't set up (SMTP_* in .env)" }, 400);
  const backend = backendId ? await prisma.storageBackend.findUnique({ where: { id: backendId } }) : null;
  if (backendId && !backend) return json({ error: "Unknown backend" }, 400);
  const check = await checkViewPassword(auth.userId, body.viewPassword, null);
  if (!check.ok) return json({ error: check.error }, check.status);

  try {
    const items = await auth.bw.items();
    const ctx = await orgContext(auth.bw);
    const list = (await rows(auth.userId, items, ctx.names)).sort((a, b) => a.name.localeCompare(b.name));
    const me = await prisma.user.findUnique({ where: { id: auth.userId }, select: { name: true } });
    const file = await buildExport(list, items, body.viewPassword, me?.name ?? "an admin");
    const name = exportName();

    const sent: string[] = [], failed: string[] = [];
    if (email) {
      await sendMail({ to: email, subject: `Pi-Dashboard Vault export ${name.slice(19, 26)}`, attachments: [{ filename: name, content: file }],
        text: "Your monthly Pi-Dashboard Vault export is attached.\n\nIt is locked: open it with your view password (it is not in this email).\n" })
        .then(() => sent.push(`email ${email}`), (e) => failed.push(`email: ${e instanceof Error ? e.message : e}`));
    }
    if (backend) await putBytes(backend, `vault-exports/${name}`, file).then(() => sent.push(backend.name), (e) => failed.push(`${backend.name}: ${e instanceof Error ? e.message : e}`));
    await getSettings(); // make sure the row exists
    await prisma.storageSettings.update({ where: { id: 1 }, data: { vaultExportEmail: email, vaultExportBackendId: backendId } });
    await logVault(auth.userId, null, "monthly-export", null, ["download", ...sent].join(", ") + (failed.length ? `; failed: ${failed.join("; ")}` : ""));
    await audit(auth.userId, "vault", "export", name, { accounts: list.length, sent, failed: failed.length });

    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
        "X-Export-Delivery": encodeURIComponent(JSON.stringify({ sent, failed })),
      },
    });
  } catch (e) {
    return vaultError(e);
  }
}
