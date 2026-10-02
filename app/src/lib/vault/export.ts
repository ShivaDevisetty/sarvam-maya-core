import XlsxPopulate from "xlsx-populate";
import { prisma } from "@/lib/prisma";
import { TZ, zonedTime } from "@/lib/storage/schedule";
import type { BwItem } from "./bw";
import type { Row } from "./data";

// The monthly Vault export: one Excel file, encrypted with Excel's own open password (ECMA-376 agile encryption,
// AES-256) so Excel, Numbers and LibreOffice open it after asking for the password. Built in memory, never
// written to the Pi's disk. The password is the admin's view password, typed for this export and not stored.

export const POLICY_LABEL: Record<string, string> = { "90": "90 days", "180": "180 days", "365": "365 days", never: "Never" };
const day = (iso: string | Date) => new Date(iso).toLocaleDateString("en-GB", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });

// Start of the current month in the dashboard's time zone; the export is due once per month from then on.
export function monthStart(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit" }).formatToParts(now).map((x) => [x.type, x.value]));
  return zonedTime(Number(p.year), Number(p.month), 1, 0, 0, TZ);
}
export async function lastExport() {
  return prisma.vaultActivity.findFirst({ where: { action: "monthly-export" }, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } });
}
export const exportDue = async () => ((await lastExport())?.createdAt ?? new Date(0)) < monthStart();
export const exportName = (now = new Date()) => `pi-dashboard-vault-${new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(now)}.xlsx`;

export async function buildExport(rows: Row[], items: BwItem[], password: string, by: string) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const wb = await XlsxPopulate.fromBlankAsync();
  const sheet = (i: number | string, name: string, header: string[], data: (string | number)[][], widths: number[]) => {
    const s = typeof i === "number" ? wb.sheet(i).name(name) : wb.addSheet(name);
    s.cell("A1").value([header, ...data]);
    s.range(`A1:${String.fromCharCode(64 + header.length)}1`).style("bold", true).style("fill", "E3E6EA");
    widths.forEach((w, k) => s.column(String.fromCharCode(65 + k)).width(w));
    s.freezePanes("A2");
    return s;
  };

  sheet(0, "Accounts", ["Name", "Collection", "Type", "Username", "Password", "Address", "2-step", "2-step types", "Change every", "Last changed", "Risk", "Description"],
    rows.map((r) => [r.name, r.collection ?? "", r.type, r.username, byId.get(r.id)?.login?.password ?? "", r.uri ?? "", r.twofaEnabled ? "On" : "Off", r.twofaTypes.join(", "), POLICY_LABEL[r.policy] ?? r.policy, day(r.lastChanged) + (r.due ? " (due)" : ""), r.risk?.level ?? "", r.notes ?? ""]),
    [22, 12, 10, 28, 24, 30, 7, 24, 12, 18, 8, 30]);

  sheet("old", "Old passwords", ["Account", "Username", "Password", "Replaced on"],
    rows.flatMap((r) => (byId.get(r.id)?.passwordHistory ?? []).map((h) => [r.name, r.username, h.password, day(h.lastUsedDate)])),
    [22, 28, 24, 16]);

  const since = monthStart();
  const activity = await prisma.vaultActivity.groupBy({ by: ["userId", "action"], where: { createdAt: { gte: since } }, _count: true });
  const names = new Map((await prisma.user.findMany({ select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const count = (level: string) => rows.filter((r) => r.risk?.level === level).length;
  const report: (string | number)[][] = [
    ["Generated", `${day(new Date())} by ${by}`],
    ["Accounts", rows.length],
    ["High risk", count("High")], ["Medium risk", count("Medium")], ["Low risk", count("Low")],
    ["Two-step off", rows.filter((r) => !r.twofaEnabled).map((r) => r.name).join(", ") || "None"],
    ["Password change due", rows.filter((r) => r.due).map((r) => r.name).join(", ") || "None"],
    ["", ""],
    [`Activity since ${day(since)}`, ""],
    ...activity.map((a) => [`${names.get(a.userId) ?? "?"}: ${a.action}`, a._count]),
  ];
  sheet("report", "Report", ["Item", "Value"], report, [34, 70]);

  sheet("codes", "Backup codes", ["Account", "File", "Size"],
    rows.flatMap((r) => r.attachments.map((a) => [r.name, a.fileName, a.sizeName])), [22, 40, 10])
    .cell(`A${2 + rows.reduce((n, r) => n + r.attachments.length, 0) + 1}`).value("The files themselves stay in Vaultwarden (open them from the Vault page).");

  return wb.outputAsync({ password });
}
