import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { isRule, isTemplate, MAX_RULES, readImport, withImport, withoutImport, type ImportTemplate, type MerchantRule } from "@/lib/importPreferences";
import { prisma } from "@/lib/prisma";

// What the statement import remembers for the signed-in account (lib/importPreferences.ts): merchant rules and how each
// bank's file is read. Admins and members, their own only; kept in the account's preferences.
// GET                        { rules, templates }, less any whose category or account is gone
// PUT { rules?, template? }  adds or replaces; every category and account must be the account's own
// DELETE ?merchant= or ?template=  forgets one
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function owner() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAuthorizedUser(user.role) ? user.id : null;
}
const own = async (id: string) => {
  const [categories, accounts] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { userId: id }, select: { id: true } }),
    prisma.expenseAccount.findMany({ where: { userId: id }, select: { id: true } }),
  ]);
  return { categories: new Set(categories.map((c) => c.id)), accounts: new Set(accounts.map((a) => a.id)) };
};
// The row is locked while it's read and written, so two devices saving at once both keep theirs.
const change = (id: string, next: (preferences: unknown) => Record<string, unknown>) => prisma.$transaction(async (tx) => {
  const rows = await tx.$queryRaw<{ preferences: unknown }[]>`SELECT "preferences" FROM "users" WHERE "id" = ${id} FOR UPDATE`;
  const preferences = next(rows[0]?.preferences);
  await tx.user.update({ where: { id }, data: { preferences: preferences as Prisma.InputJsonValue } });
  return readImport(preferences);
}, { maxWait: 5_000, timeout: 5_000 });

export async function GET() {
  const id = await owner();
  if (!id) return bad("Unauthorized", 401);
  const [user, mine] = await Promise.all([prisma.user.findUnique({ where: { id }, select: { preferences: true } }), own(id)]);
  const { rules, templates } = readImport(user?.preferences);
  return NextResponse.json({ rules: rules.filter((r) => mine.categories.has(r.categoryId)), templates: templates.filter((t) => mine.accounts.has(t.accountId)) });
}

export async function PUT(req: NextRequest) {
  const id = await owner();
  if (!id) return bad("Unauthorized", 401);
  const body = await req.json().catch(() => null) as { rules?: unknown; template?: unknown } | null;
  const rules = body?.rules ?? [], template = body?.template;
  if (!body || !Array.isArray(rules) || rules.length > MAX_RULES || !rules.every(isRule) || (template !== undefined && !isTemplate(template))) return bad("Those import settings can't be read");
  const mine = await own(id);
  if (!rules.every((rule: MerchantRule) => mine.categories.has(rule.categoryId))) return bad("That category does not belong to you");
  if (template !== undefined && !mine.accounts.has((template as ImportTemplate).accountId)) return bad("That account does not belong to you");
  return NextResponse.json(await change(id, (preferences) => withImport(preferences, { rules, template: template as ImportTemplate | undefined })));
}

export async function DELETE(req: NextRequest) {
  const id = await owner();
  if (!id) return bad("Unauthorized", 401);
  const merchant = req.nextUrl.searchParams.get("merchant"), template = req.nextUrl.searchParams.get("template");
  if (!merchant && !template) return bad("Say which rule or template to forget");
  return NextResponse.json(await change(id, (preferences) => withoutImport(preferences, { merchant, template })));
}
