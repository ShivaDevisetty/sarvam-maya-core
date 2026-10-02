// Registers background job types and scheduled tasks. Imported once from instrumentation.ts.
// Each Data & Storage / Vault section adds its own lines here.
import { prisma } from "@/lib/prisma";
import { registerJob } from "@/lib/jobs";
import { registerTask } from "@/lib/scheduler";
import { thumbFor, THUMBABLE } from "@/lib/storage/thumbs";
import { Bw } from "@/lib/vault/bw";
import { activeUsers, isIdle, lockVault } from "@/lib/vault/session";

// Vault: lock after 10 minutes without use, and lock any bw serve left unlocked with no record here (after a
// dashboard restart nobody is tracking its idle time).
registerTask("vault-idle-lock", async () => {
  for (const { id } of await prisma.user.findMany({ select: { id: true } })) {
    if (activeUsers().includes(id) && !isIdle(id)) continue;
    const status = await (await Bw.forUser(id)).status().then((s) => s.status, () => null);
    if (status === "unlocked") await lockVault(id, "idle");
  }
});

// Uploads: make the thumbnails that are missing (photos from before thumbnails were on, or after a cache clear).
registerJob("thumbnails", async ({ progress }) => {
  const photos = (await prisma.fileRecord.findMany({ where: { thumbPath: null, deletedAt: null }, select: { id: true, fileName: true } })).filter((f) => THUMBABLE.test(f.fileName));
  let made = 0;
  for (const [i, f] of photos.entries()) {
    const file = await prisma.fileRecord.findUnique({ where: { id: f.id } });
    if (file && (await thumbFor(file).catch(() => null))) made++;
    await progress(((i + 1) / photos.length) * 100, `${i + 1} of ${photos.length} photos`);
  }
  return { made, total: photos.length };
}, "cpu");
