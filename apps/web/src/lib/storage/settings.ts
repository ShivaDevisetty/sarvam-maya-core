import type { StorageSettings } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

// The single storage_settings row (created with defaults on first read). Pages fire several requests at once, so on
// a new database two can race to create it: the loser reads the row the winner made.
const readSettings = unstable_cache(
  () =>
    prisma.storageSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} })
      .catch(() => prisma.storageSettings.findUniqueOrThrow({ where: { id: 1 } })),
  ["storage-settings"],
  { revalidate: 300, tags: ["storage-settings"] },
);

// The cache hands back JSON, so its date is a string again on a hit: made a Date here, as Prisma's type says.
export const getSettings = async (): Promise<StorageSettings> => {
  const s = await readSettings();
  return { ...s, updatedAt: new Date(s.updatedAt) };
};

// What the page may see: all of it (Drive credentials live per account in storage_connections, ADR 0011).
export const publicSettings = (settings: StorageSettings) => settings;

// Validates a PATCH from any Data & Storage card; returns the fields to save or an error message.
export function readSettingsPatch(body: Record<string, unknown>): Partial<StorageSettings> | string {
  const out: Record<string, unknown> = {};
  const int = (k: string, min: number, max: number) => {
    if (body[k] === undefined) return true;
    const n = Number(body[k]);
    if (!Number.isInteger(n) || n < min || n > max) return false;
    out[k] = n; return true;
  };
  if (!int("maxUploadMb", 1, 10_240)) return "Maximum upload size: 1 to 10240 MB";
  if (!int("trashDays", 1, 365)) return "Empty the trash after 1 to 365 days";
  if (body.thumbnails !== undefined) out.thumbnails = body.thumbnails === true;
  if (body.allowedTypes !== undefined) {
    const list = String(body.allowedTypes).toLowerCase().split(/[\s,;]+/).map((t) => t.replace(/^\./, "")).filter(Boolean);
    if (list.some((t) => !/^[a-z0-9]{1,10}$/.test(t))) return "File types are extensions like jpg, pdf, mp4";
    out.allowedTypes = [...new Set(list)].join(",");
  }
  return out as Partial<StorageSettings>;
}
