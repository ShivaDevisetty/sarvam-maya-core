// Vault release 2a (ADR 0014): moving entries sealed on the server (format 1) to the browser's vault key (format 2).
// The browser gets each old entry's payload once, after the master-password proof, seals it, and sends it back; the
// server swaps an entry only if it's still the same format-1 entry it handed out. No "@/" imports: move.check.ts runs
// under plain ts-node.

import { MAX_SEALED_ENTRY, readSealedEntry } from "./keyRecord";

export const MOVE_BATCH = 50; // entries per request; an entry is usually 1-2 KB sealed
export const MAX_BATCH_CHARS = MAX_SEALED_ENTRY; // and a batch stays under Vercel's 4.5 MB body limit in total

export type MoveItem = { id: string; updatedAt: string; sealed: { ciphertext: string; iv: string } };

// A batch from the browser, checked: at most MOVE_BATCH entries, each with its id, the updatedAt it was handed out
// with, and a sealed value. Anything else is refused as a whole.
export function parseMoveBatch(body: unknown): MoveItem[] | string {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length === 0) return "No entries to move";
  if (items.length > MOVE_BATCH) return `At most ${MOVE_BATCH} entries at a time`;
  const out: MoveItem[] = [];
  const seen = new Set<string>();
  let chars = 0;
  for (const raw of items) {
    const it = raw as Partial<MoveItem> | null;
    if (!it || typeof it.id !== "string" || !/^[\w-]{8,40}$/.test(it.id)) return "Each entry needs its id";
    if (seen.has(it.id)) return "An entry is listed twice";
    if (typeof it.updatedAt !== "string" || Number.isNaN(Date.parse(it.updatedAt))) return "Each entry needs the updatedAt it was given";
    const sealed = readSealedEntry(it.sealed);
    if (!sealed) return "Each entry needs a sealed value";
    chars += sealed.ciphertext.length;
    if (chars > MAX_BATCH_CHARS) return "This batch is too large; send fewer entries at a time";
    seen.add(it.id);
    out.push({ id: it.id, updatedAt: it.updatedAt, sealed });
  }
  return out;
}

// What a moved entry seals: everything the old payload held (password, notes, address, card fields, extra fields), with
// an empty password history if it had none, as a new entry starts (components/vault/api.ts).
export function payloadForSealing(payload: Record<string, unknown>): Record<string, unknown> {
  return { ...payload, passwordHistory: Array.isArray(payload.passwordHistory) ? payload.passwordHistory : [] };
}

// Whether a moved entry opens to the same secret it started with (the browser's check after the move).
export function sameSecret(before: Record<string, unknown>, after: Record<string, unknown>): boolean {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)].filter((k) => k !== "passwordHistory"));
  return [...keys].every((k) => JSON.stringify(before[k] ?? null) === JSON.stringify(after[k] ?? null));
}
