import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { decryptPayload } from "@/lib/fieldCrypto";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { isAuth } from "@/lib/vault/keyRecord";
import { MOVE_BATCH, parseMoveBatch } from "@/lib/vault/move";
import { masterBlocked, recordMasterResult } from "@/lib/vault/secrets";

// Vault release 2a (ADR 0014): moves entries sealed on the server (format 1) to the browser's vault key (format 2).
//   GET                 -> { remaining, keyReady }: how many entries are still sealed on the server
//   POST { auth, after? } -> the next MOVE_BATCH of them (by id, after `after`) opened for the browser to seal, the ids
//                          that won't open, the last id seen and whether that was the end
//   PUT  { auth, items } -> stores what the browser sealed, only where the entry is still the same format-1 entry
// POST and PUT take the master password's unlock proof each time (counted like a wrong unlock), on top of an open vault.
// A batch is small (50 entries, a few KB each), so both stay far inside Vercel's 4.5 MB and 300 s limits.

type Auth = { userId: string; ownerId: string };

// The unlock proof, checked as /api/vault/unlock checks it. Returns an error response, or null when it's right.
async function checkProof(auth: Auth, given: unknown) {
  const minutes = await masterBlocked(auth.userId);
  if (minutes) return json({ error: `Too many wrong master passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` }, 429);
  const [key, secret] = await Promise.all([
    prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }),
    prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { masterPwHash: true } }),
  ]);
  if (!key || !secret?.masterPwHash) return json({ error: "Set up the browser key first (Vault › Master password)." }, 409);
  if (!isAuth(given)) return json({ error: "Enter your master password" }, 400);
  const ok = await bcrypt.compare(given, secret.masterPwHash);
  await recordMasterResult(auth.userId, ok);
  return ok ? null : json({ error: "Wrong master password." }, 403);
}

export async function GET() {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const [remaining, key] = await Promise.all([
    prisma.vaultItem.count({ where: { userId: auth.ownerId, format: 1 } }),
    prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }),
  ]);
  return json({ remaining, keyReady: !!key });
}

export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => null);
  const refused = await checkProof(auth, body?.auth);
  if (refused) return refused;

  const after = typeof body?.after === "string" && /^[\w-]{8,40}$/.test(body.after) ? body.after : null;
  const rows = await prisma.vaultItem.findMany({
    where: { userId: auth.ownerId, format: 1, ...(after ? { id: { gt: after } } : {}) },
    select: { id: true, updatedAt: true, ciphertext: true, iv: true, authTag: true },
    orderBy: { id: "asc" },
    take: MOVE_BATCH,
  });
  const items: { id: string; updatedAt: string; payload: Record<string, unknown> }[] = [];
  const unreadable: string[] = [];
  for (const r of rows) {
    try {
      const payload = JSON.parse(decryptPayload({ ciphertext: r.ciphertext, iv: r.iv, tag: r.authTag, keyVersion: 1 }));
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("not an entry");
      items.push({ id: r.id, updatedAt: r.updatedAt.toISOString(), payload });
    } catch {
      unreadable.push(r.id); // stays on the server's key, untouched; the browser reports it
    }
  }
  if (items.length) await logVault(auth.userId, null, "move-read", null, `${items.length} entries opened to move`);
  return json({ items, unreadable, last: rows.at(-1)?.id ?? null, done: rows.length < MOVE_BATCH });
}

export async function PUT(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => null);
  const refused = await checkProof(auth, body?.auth);
  if (refused) return refused;
  const items = parseMoveBatch(body);
  if (typeof items === "string") return json({ error: items }, 400);

  // Each swap happens only if the entry is still this owner's, still format 1 and unchanged since it was handed out;
  // an entry edited meanwhile is skipped and comes round again on the next pass.
  const results = await prisma.$transaction(
    items.map((it) =>
      prisma.vaultItem.updateMany({
        where: { id: it.id, userId: auth.ownerId, format: 1, updatedAt: new Date(it.updatedAt) },
        data: { ciphertext: it.sealed.ciphertext, iv: it.sealed.iv, authTag: "", format: 2 },
      })
    )
  );
  const moved = items.filter((_, i) => results[i].count === 1).map((it) => it.id);
  const skipped = items.filter((_, i) => results[i].count !== 1).map((it) => it.id);
  if (moved.length) await logVault(auth.userId, null, "move", null, `${moved.length} entries moved to the browser key`);
  return json({ moved, skipped });
}
