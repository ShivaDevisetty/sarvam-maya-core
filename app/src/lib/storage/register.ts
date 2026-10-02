// Registers background job types and scheduled tasks. Imported once from instrumentation.ts.
// Each Data & Storage / Vault section adds its own lines here.
import { prisma } from "@/lib/prisma";
import { registerTask } from "@/lib/scheduler";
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
