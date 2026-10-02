import type { StorageSettings } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { FILE_KINDS } from "@/lib/fileKinds";

// The single storage_settings row (created with defaults on first read).
export const getSettings = () => prisma.storageSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

export type DefaultBackends = Partial<Record<(typeof FILE_KINDS)[number], string>>;
export const defaultsOf = (s: StorageSettings) => (s.defaultBackends ?? {}) as DefaultBackends;

// Validates a PATCH from any Data & Storage card; returns the fields to save or an error message.
export async function readSettingsPatch(body: Record<string, unknown>): Promise<Partial<StorageSettings> | string> {
  const out: Record<string, unknown> = {};
  const int = (k: string, min: number, max: number) => {
    if (body[k] === undefined) return true;
    const n = Number(body[k]);
    if (!Number.isInteger(n) || n < min || n > max) return false;
    out[k] = n; return true;
  };
  if (!int("maxUploadMb", 1, 10_240)) return "Maximum upload size: 1 to 10240 MB";
  if (!int("backupWeekday", 0, 6)) return "Pick a weekday";
  if (!int("backupRetention", 1, 100)) return "Keep between 1 and 100 backups";
  if (!int("trashDays", 1, 365)) return "Empty the trash after 1 to 365 days";
  for (const k of ["compressImages", "thumbnails"]) if (body[k] !== undefined) out[k] = body[k] === true;
  if (body.allowedTypes !== undefined) {
    const list = String(body.allowedTypes).toLowerCase().split(/[\s,;]+/).map((t) => t.replace(/^\./, "")).filter(Boolean);
    if (list.some((t) => !/^[a-z0-9]{1,10}$/.test(t))) return "File types are extensions like jpg, pdf, mp4";
    out.allowedTypes = [...new Set(list)].join(",");
  }
  if (body.backupSchedule !== undefined) {
    if (!["off", "daily", "weekly"].includes(String(body.backupSchedule))) return "Schedule: off, daily or weekly";
    out.backupSchedule = String(body.backupSchedule);
  }
  if (body.backupTime !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.backupTime))) return "Time as HH:MM";
    out.backupTime = String(body.backupTime);
  }
  const ids = new Set((await prisma.storageBackend.findMany({ select: { id: true } })).map((b) => b.id));
  if (body.cloudBackendId !== undefined) {
    const id = body.cloudBackendId === null || body.cloudBackendId === "" ? null : String(body.cloudBackendId);
    if (id && !ids.has(id)) return "Unknown backend";
    if (id && (await prisma.storageBackend.findUnique({ where: { id } }))?.kind === "local") return "The cloud copy needs a cloud backend";
    out.cloudBackendId = id;
  }
  if (body.defaultBackends !== undefined) {
    const raw = body.defaultBackends as Record<string, unknown>;
    if (!raw || typeof raw !== "object") return "Invalid defaults";
    const next: DefaultBackends = {};
    for (const kind of FILE_KINDS) {
      const v = raw[kind];
      if (v === undefined || v === null || v === "") continue;
      if (!ids.has(String(v))) return "Unknown backend";
      next[kind] = String(v);
    }
    out.defaultBackends = next;
  }
  return out as Partial<StorageSettings>;
}
