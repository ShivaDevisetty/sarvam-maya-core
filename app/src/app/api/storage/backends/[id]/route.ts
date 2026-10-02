import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { readConfigInput, sealConfig, testBackend, type Kind } from "@/lib/storage/backends";
import { json, storageUser } from "@/lib/storage/guard";
import { defaultsOf, getSettings } from "@/lib/storage/settings";

type Params = { params: Promise<{ id: string }> };

// POST /api/storage/backends/:id -> Test connection.
export async function POST(_request: Request, { params }: Params) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const b = await prisma.storageBackend.findUnique({ where: { id } });
  if (!b) return json({ error: "Not found" }, 404);
  const result = await testBackend(b);
  await prisma.storageBackend.update({ where: { id }, data: { status: result.ok ? "ok" : "error", statusNote: result.note.slice(0, 300), testedAt: new Date() } });
  await audit(auth.userId, "data-storage", "backend.test", b.name, { ok: result.ok });
  return json(result);
}

// PATCH /api/storage/backends/:id { name?, new credentials? } -> rename or replace the credentials.
export async function PATCH(request: Request, { params }: Params) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const b = await prisma.storageBackend.findUnique({ where: { id } });
  if (!b) return json({ error: "Not found" }, 404);
  const body = await request.json().catch(() => ({}));
  const data: { name?: string; configEnc?: string; status?: string } = {};
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 60);
  if (b.kind !== "local" && (body.token || body.user || body.config)) {
    const config = readConfigInput(b.kind as Kind, body);
    if (typeof config === "string") return json({ error: config }, 400);
    data.configEnc = sealConfig(config);
    data.status = "untested";
  }
  await prisma.storageBackend.update({ where: { id }, data });
  await audit(auth.userId, "data-storage", "backend.update", data.name ?? b.name, { credentials: !!data.configEnc });
  return json({ ok: true });
}

// DELETE /api/storage/backends/:id -> only when no file lives there and nothing else (a default, the cloud copy, the
// monthly Vault export) uses it.
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const b = await prisma.storageBackend.findUnique({ where: { id }, include: { _count: { select: { files: true } } } });
  if (!b) return json({ error: "Not found" }, 404);
  if (b._count.files) return json({ error: `${b._count.files} file(s) are stored there. Move or delete them first.` }, 409);
  const s = await getSettings();
  if (Object.values(defaultsOf(s)).includes(id)) return json({ error: "It is a default for a file type. Change the defaults first." }, 409);
  if (s.cloudBackendId === id) return json({ error: "It receives the cloud backup copy. Turn that off first." }, 409);
  if (s.vaultExportBackendId === id) return json({ error: "The monthly Vault export is saved there. Pick another place in the Vault's Monthly export first." }, 409);
  await prisma.storageBackend.delete({ where: { id } });
  await audit(auth.userId, "data-storage", "backend.remove", b.name, { kind: b.kind });
  return json({ ok: true });
}
