import bcrypt from "bcryptjs";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { json, passwordMatches, storageUser } from "@/lib/storage/guard";

// POST /api/admins/reset { targetId, password, newPassword, confirm } -> set a new password for the OTHER admin
// (e.g. they are locked out). Needs your own password and the other admin's name typed exactly. Your own password
// is changed in Profile & Security instead. Every attempt is in the audit log.
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const target = typeof body.targetId === "string" ? await prisma.user.findUnique({ where: { id: body.targetId }, select: { id: true, name: true, role: true } }) : null;
  if (!target) return json({ error: "Account not found" }, 404);
  if (target.id === auth.userId) return json({ error: "Change your own password in Profile & Security" }, 400);
  if (!(await passwordMatches(auth.userId, body.password))) {
    await audit(auth.userId, "accounts", "admin.reset-denied", target.name, { reason: "wrong password" });
    return json({ error: "Your password is wrong" }, 403);
  }
  if (body.confirm !== target.name) return json({ error: `Type ${target.name} exactly to confirm` }, 400);
  if (typeof body.newPassword !== "string" || body.newPassword.length < 8) return json({ error: "The new password needs at least 8 characters" }, 400);
  await prisma.user.update({ where: { id: target.id }, data: { passwordHash: await bcrypt.hash(body.newPassword, 10) } });
  await audit(auth.userId, "accounts", "admin.reset-password", target.name);
  return json({ ok: true });
}
