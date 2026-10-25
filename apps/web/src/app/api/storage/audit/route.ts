import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";

// GET /api/storage/audit?actor=<userId|scheduled>&action=<action>&before=<iso> -> 50 entries, newest first, and the
// admins and action types to filter by.
export async function GET(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const q = new URL(request.url).searchParams;
  const actor = q.get("actor"), action = q.get("action"), before = q.get("before");
  const where = {
    ...(actor === "scheduled" ? { actorId: null } : actor ? { actorId: actor } : {}),
    ...(action ? { action } : {}),
    ...(before && !Number.isNaN(Date.parse(before)) ? { createdAt: { lt: new Date(before) } } : {}),
  };
  const [entries, admins, actions] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, include: { actor: { select: { name: true } } } }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { createdAt: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  return json({
    entries: entries.map((e) => ({ id: e.id, at: e.createdAt, who: e.actor?.name ?? "Daily cron", area: e.area, action: e.action, target: e.target, details: e.details })),
    admins, actions: actions.map((a) => a.action),
  });
}
