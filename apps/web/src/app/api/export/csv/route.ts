import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAdmin, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseTripMetadata } from "@/lib/trips";

// GET /api/export/csv?module=todo|fitness|travel|ids: Settings › More › Export CSV File, one module as a spreadsheet
// (Cashflow has its own, /api/expenses/export?format=csv). Each module keeps its own access rule: Fitness is the admin's
// and invited members' (their own data), the rest the admin's. My IDs leaves document numbers out on purpose. A few
// hundred rows at most, well inside the 4.5 MB response limit.
type Module = "todo" | "fitness" | "travel" | "ids";
const MEMBERS_TOO: Module[] = ["fitness"];

// A cell: quoted when it holds a comma, quote or line break; text that a spreadsheet would run as a formula
// (= + - @ at the start) gets a leading apostrophe.
function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
const csv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

async function build(module: Module, userId: string): Promise<string> {
  if (module === "todo") {
    const tasks = await prisma.task.findMany({ where: { userId }, orderBy: [{ list: "asc" }, { createdAt: "asc" }] });
    return csv(["list", "title", "due date", "reminder", "important", "done", "notes"], tasks.map((t) => [t.list, t.title, t.dueDate, t.reminderAt?.toISOString() ?? "", t.important ? "yes" : "no", t.completed ? "yes" : "no", t.notes]));
  }
  if (module === "fitness") {
    const rows = await prisma.bodyMeasurement.findMany({ where: { userId }, orderBy: { date: "asc" } });
    return csv(["date", "weight (kg)", "body fat %", "waist (cm)", "chest (cm)", "hips (cm)", "arms (cm)", "thighs (cm)", "resting heart rate", "notes"],
      rows.map((m) => [m.date, m.weightKg, m.bodyFatPct, m.waistCm, m.chestCm, m.hipsCm, m.armsCm, m.thighsCm, m.restingHeartRate, m.notes]));
  }
  if (module === "travel") {
    const trips = await prisma.trip.findMany({ where: { userId }, orderBy: { title: "asc" } });
    return csv(["place", "destination", "country", "status", "kind", "start", "end", "notes"],
      trips.map((t) => [t.title, t.destination, t.country, t.status, t.category, t.startDate, t.endDate, parseTripMetadata(t.notes).userNotes]));
  }
  const ids = await prisma.identityRecord.findMany({ where: { userId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return csv(["document", "issued", "expires", "status", "notes"], ids.map((r) => [r.identityType, r.issueDate, r.expiryDate, r.status, r.notes]));
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = req.nextUrl.searchParams.get("module");
  if (raw !== "todo" && raw !== "fitness" && raw !== "travel" && raw !== "ids") return NextResponse.json({ error: "module must be one of: todo, fitness, travel, ids" }, { status: 400 });
  const module: Module = raw;
  const role = (session.user as { role?: unknown }).role;
  if (!(MEMBERS_TOO.includes(module) ? isAuthorizedUser(role) : isAdmin(role))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await build(module, await dataOwnerOf((session.user as { id: string }).id));
  const name = { todo: "to-do", fitness: "fitness", travel: "travel", ids: "my-ids" }[module];
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
