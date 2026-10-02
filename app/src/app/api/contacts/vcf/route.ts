import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getContactsUser, logContacts } from "@/lib/contactsServer";
import { bad, cleanBody } from "@/lib/bankingServer";
import { CONTACTS as cfg, RELATIONSHIPS } from "@/lib/contactSections";
import { dupKeys, parseVcf, toVcf } from "@/lib/vcard";

// Contacts .vcf (vCard) import and export, for iPhone and Android address books.
const MAX_BYTES = 25 * 1024 * 1024; // photos make phone exports big; they are skipped on import
const MAX_CONTACTS = 5000;
const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : null);

// GET /api/contacts/vcf: every contact as one vCard 3.0 file.
export async function GET() {
  const auth = await getContactsUser();
  if (auth.error) return auth.error;
  const rows = await prisma.contact.findMany({ where: { userId: auth.userId }, orderBy: { name: "asc" } });
  const label = (v: string) => RELATIONSHIPS.find((o) => o.value === v)?.label ?? v;
  await logContacts(auth.userId!, "exported", "vcf", `Exported ${rows.length} contacts to a .vcf file`);
  return new NextResponse(toVcf(rows, label), {
    headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": `attachment; filename="contacts-${new Date().toISOString().slice(0, 10)}.vcf"`, "Cache-Control": "no-store" },
  });
}

// POST /api/contacts/vcf with the .vcf file as the body: saves new contacts, skips ones already here.
export async function POST(req: NextRequest) {
  const auth = await getContactsUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return bad("That file is over 25 MB", 413);
  const text = await req.text();
  if (text.length > MAX_BYTES) return bad("That file is over 25 MB", 413);

  const cards = parseVcf(text);
  if (!cards.length) return bad("No contacts found. Pick a .vcf file exported from your phone's Contacts app.");
  if (cards.length > MAX_CONTACTS) return bad(`That file has ${cards.length} contacts; the limit is ${MAX_CONTACTS} per import.`);

  // A card is a duplicate when its phone (last 10 digits) or email is already here; with neither, its name.
  const existing = await prisma.contact.findMany({ where: { userId }, select: { name: true, phone: true, email: true } });
  const seen = new Set(existing.flatMap((c) => [...dupKeys(c), `n:${c.name.trim().toLowerCase().replace(/\s+/g, " ")}`]));

  const data: Record<string, unknown>[] = [];
  const problems: string[] = [];
  let skipped = 0;
  for (const c of cards) {
    const category = c.categories.map((x) => x.toLowerCase());
    const relationship = RELATIONSHIPS.find((o) => category.includes(o.value) || category.includes(o.label.toLowerCase()))?.value ?? "other";
    const body = {
      name: clip(c.name, 120), relationship, phone: clip(c.phones[0], 120), email: clip(c.emails[0], 120),
      birthday: c.birthday, anniversary: c.anniversary, company: clip(c.company, 120), city: clip(c.city, 120), notes: clip(c.notes, 1000),
    };
    const keys = dupKeys({ name: body.name!, phone: body.phone, email: body.email });
    if (keys.some((k) => seen.has(k))) { skipped++; continue; }
    const cleaned = await cleanBody(cfg, body, userId, false);
    if (cleaned.error) { problems.push(`${c.name}: ${cleaned.error}`); continue; }
    keys.forEach((k) => seen.add(k));
    seen.add(`n:${body.name!.trim().toLowerCase().replace(/\s+/g, " ")}`);
    data.push({ userId, ...cleaned.data });
  }

  if (data.length) {
    await prisma.contact.createMany({ data: data as any });
    await logContacts(userId, "imported", "vcf", `Imported ${data.length} contacts from a .vcf file (${skipped} already here)`);
  }
  return NextResponse.json({ found: cards.length, imported: data.length, skipped, failed: problems.length, problems: problems.slice(0, 5) });
}
