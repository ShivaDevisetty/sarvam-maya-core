import { audit } from "@/lib/audit";
import { DRIVES } from "@/lib/drives";
import { prisma } from "@/lib/prisma";
import { KINDS, readConfigInput, sealConfig, shapeBackend as shape, type Kind } from "@/lib/storage/backends";
import { json, storageUser } from "@/lib/storage/guard";

// GET /api/storage/backends -> backends (credentials described, never returned).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const list = await prisma.storageBackend.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { files: true } } } });
  return json({ backends: list.map((b) => shape(b, b._count.files)), drives: DRIVES.map((d) => ({ id: d.id, label: d.label })) });
}

// POST /api/storage/backends { name, kind, drive? (local), token / user+pass / config (remotes) }
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind) as Kind;
  if (!KINDS.includes(kind)) return json({ error: "Choose a backend type" }, 400);
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  if (!name) return json({ error: "Give it a name" }, 400);
  let drive: string | null = null, configEnc: string | null = null;
  if (kind === "local") {
    drive = String(body.drive);
    if (!DRIVES.some((d) => d.id === drive)) return json({ error: "Choose a drive" }, 400);
  } else {
    const config = readConfigInput(kind, body);
    if (typeof config === "string") return json({ error: config }, 400);
    configEnc = sealConfig(config);
  }
  const created = await prisma.storageBackend.create({ data: { name, kind, drive, configEnc, createdBy: auth.userId } });
  await audit(auth.userId, "data-storage", "backend.add", name, { kind, drive });
  return json({ backend: shape(created) }, 201);
}
