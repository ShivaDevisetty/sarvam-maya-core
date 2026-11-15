import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { roleCanOpen } from "@/lib/admins";
import { authOptions, dataOwnerOf, isAdmin, isAuthorizedUser } from "@/lib/auth";
import { brandDomain } from "@/lib/brandLogos";
import { prisma } from "@/lib/prisma";
import { amountOf, grouped, interleave, PER_GROUP, SEARCH_GROUPS, searchHref, searchText, snippet, type SearchItem, type SearchModule } from "@/lib/searchCore";
import { isOpenFor } from "@/lib/vault/session";

// GET /api/search?q=netflix → { groups: [{ module, label, items: [{ id, title, subtitle?, badge?, domain?, href, ... }] }] }:
// the command palette's record search (Search everything). Signed-in accounts only, each searching its own records
// (dataOwnerOf) in the modules its role can open (roleCanOpen: a member gets Spending, Journey and their own support
// tickets). Case-insensitive "contains" on names, titles and notes, a typed number also matching amounts, five per
// kind, all at once. Never searched or returned: encrypted columns (account numbers, Vault secrets) and Vault usernames.
// Vault entry titles come back only while this account's Vault is unlocked, the same rule as the Vault page.
export const maxDuration = 15;

export async function GET(req: NextRequest) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = searchText(req.nextUrl.searchParams.get("q"));
  if (!q) return NextResponse.json({ groups: [] });

  const role = user.role as string;
  const can = (module: SearchModule) => roleCanOpen(role, SEARCH_GROUPS.find((g) => g.module === module)!.gate);
  const admin = isAdmin(role);
  const userId = await dataOwnerOf(user.id);
  const has = { contains: q, mode: "insensitive" as const };
  const amount = amountOf(q);
  const take = PER_GROUP;
  const none = Promise.resolve([] as SearchItem[]);
  const money = (v: unknown) => Number(v);

  const [transactions, spendingAccounts, bankAccounts, cards, subscriptions, bills, notes, tasks, milestones, tickets, contacts, trips, events, vault] = await Promise.all([
    can("transactions") ? prisma.expenseTransaction.findMany({
      where: { userId, OR: [{ description: has }, { merchant: has }, { notes: has }, { tags: { has: q.toLowerCase() } }, ...(amount !== null ? [{ amount }] : [])] },
      orderBy: { date: "desc" }, take,
      select: { id: true, description: true, merchant: true, amount: true, currency: true, date: true, account: { select: { name: true } } },
    }).then((rows) => rows.map((t): SearchItem => ({
      id: t.id, title: t.description || t.merchant || "Transaction", subtitle: [t.merchant, t.account?.name].filter(Boolean).join(" · "),
      domain: brandDomain(t.merchant || t.description) ?? undefined, amount: money(t.amount), currency: t.currency, date: t.date.toISOString(),
      href: searchHref.transaction(t.id, t.date, t.currency),
    }))) : none,
    can("accounts") ? prisma.expenseAccount.findMany({ where: { userId, name: has }, orderBy: { sortOrder: "asc" }, take, select: { id: true, name: true, kind: true, archived: true } })
      .then((rows) => rows.map((a): SearchItem => ({ id: a.id, title: a.name, subtitle: "Spending · paid from", badge: a.archived ? "Archived" : undefined, domain: brandDomain(a.name) ?? undefined, href: searchHref.spendingAccount(a.id) }))) : none,
    admin && roleCanOpen(role, "/banking") ? prisma.bankAccount.findMany({
      where: { userId, OR: [{ accountName: has }, { institution: has }, { accountType: has }, ...(amount !== null ? [{ currentBalance: amount }] : [])] }, take,
      select: { id: true, accountName: true, institution: true, accountType: true, currentBalance: true, currency: true },
    }).then((rows) => rows.map((a): SearchItem => ({
      id: a.id, title: a.accountName, subtitle: [a.institution, a.accountType].filter(Boolean).join(" · "), domain: brandDomain(a.institution || a.accountName) ?? undefined,
      amount: money(a.currentBalance), currency: a.currency, href: searchHref.bankAccount(a.id),
    }))) : none,
    admin && roleCanOpen(role, "/banking") ? prisma.creditCard.findMany({
      where: { userId, OR: [{ cardName: has }, { issuer: has }, ...(amount !== null ? [{ currentBalance: amount }] : [])] }, take,
      select: { id: true, cardName: true, issuer: true, currentBalance: true, currency: true },
    }).then((rows) => rows.map((c): SearchItem => ({
      id: c.id, title: c.cardName, subtitle: [c.issuer, "Credit card"].filter(Boolean).join(" · "), domain: brandDomain(c.issuer || c.cardName) ?? undefined,
      amount: money(c.currentBalance), currency: c.currency, href: searchHref.card(c.id),
    }))) : none,
    can("bills") ? prisma.subscription.findMany({
      where: { userId, OR: [{ name: has }, { notes: has }, ...(amount !== null ? [{ amount }] : [])] }, orderBy: { name: "asc" }, take,
      select: { id: true, name: true, amount: true, currency: true, billingCycle: true, nextRenewal: true, nextBillingDate: true, active: true },
    }).then((rows) => rows.map((s): SearchItem => ({
      id: s.id, title: s.name, subtitle: `Subscription · ${s.billingCycle.toLowerCase()}`, badge: s.active ? undefined : "Inactive", domain: brandDomain(s.name) ?? undefined,
      amount: money(s.amount), currency: s.currency, date: (s.nextRenewal ?? s.nextBillingDate)?.toISOString(), href: admin ? searchHref.upcoming(s.id) : searchHref.budgetTab("subscriptions"),
    }))) : none,
    can("bills") ? prisma.bill.findMany({
      where: { userId, OR: [{ name: has }, ...(amount !== null ? [{ amount }] : [])] }, orderBy: { dueDate: "desc" }, take,
      select: { id: true, name: true, amount: true, currency: true, dueDate: true, paid: true },
    }).then((rows) => rows.map((b): SearchItem => ({
      id: b.id, title: b.name, subtitle: "Bill", badge: b.paid ? "Paid" : undefined, domain: brandDomain(b.name) ?? undefined,
      amount: money(b.amount), currency: b.currency, date: b.dueDate.toISOString(), href: admin ? searchHref.upcoming(b.id) : searchHref.budgetTab("scheduled"),
    }))) : none,
    admin && can("notes") ? prisma.note.findMany({ where: { userId, deletedAt: null, OR: [{ title: has }, { content: has }, { tags: { has: q.toLowerCase() } }] }, orderBy: { updatedAt: "desc" }, take, select: { id: true, title: true, content: true } })
      .then((rows) => rows.map((n): SearchItem => ({ id: n.id, title: n.title || "Untitled note", subtitle: `Note · ${snippet(n.content, q)}`, href: searchHref.note(n.id) }))) : none,
    admin && roleCanOpen(role, "/tasks") ? prisma.task.findMany({ where: { userId, OR: [{ title: has }, { notes: has }] }, orderBy: [{ completed: "asc" }, { updatedAt: "desc" }], take, select: { id: true, title: true, list: true, dueDate: true, completed: true } })
      .then((rows) => rows.map((t): SearchItem => ({ id: t.id, title: t.title, subtitle: `To-Do · ${t.list}`, badge: t.completed ? "Done" : undefined, date: t.dueDate?.toISOString(), href: searchHref.task(t.id, t.list, t.completed) }))) : none,
    roleCanOpen(role, "/profile/journey") ? prisma.lifeMilestone.findMany({ where: { userId, OR: [{ title: has }, { description: has }, { institutionOrOrg: has }, { location: has }] }, orderBy: { sortOrder: "asc" }, take, select: { id: true, title: true, category: true, year: true, institutionOrOrg: true } })
      .then((rows) => rows.map((m): SearchItem => ({ id: m.id, title: m.title, subtitle: ["Journey", m.institutionOrOrg, m.year].filter(Boolean).join(" · "), badge: m.category, href: searchHref.milestone(m.id) }))) : none,
    // Support tickets are a member's own (the admin answers them in Settings).
    !admin ? prisma.supportTicket.findMany({ where: { userId: user.id, subject: has }, orderBy: { updatedAt: "desc" }, take, select: { id: true, subject: true, status: true } })
      .then((rows) => rows.map((t): SearchItem => ({ id: t.id, title: t.subject, subtitle: "Support ticket", badge: t.status.toLowerCase(), href: searchHref.ticket(t.id) }))) : none,
    admin && can("people") ? prisma.contact.findMany({ where: { userId, OR: [{ name: has }, { company: has }, { city: has }, { relationship: has }, { email: has }] }, orderBy: { name: "asc" }, take, select: { id: true, name: true, relationship: true, company: true, city: true } })
      .then((rows) => rows.map((c): SearchItem => ({ id: c.id, title: c.name, subtitle: [c.relationship, c.company, c.city].filter(Boolean).join(" · "), href: searchHref.contact(c.id) }))) : none,
    admin && can("trips") ? prisma.trip.findMany({ where: { userId, OR: [{ title: has }, { destination: has }, { country: has }] }, orderBy: { startDate: { sort: "desc", nulls: "last" } }, take, select: { id: true, title: true, destination: true, status: true, startDate: true } })
      .then((rows) => rows.map((t): SearchItem => ({ id: t.id, title: t.title, subtitle: t.destination, badge: t.status, date: t.startDate?.toISOString(), href: searchHref.trip(t.id) }))) : none,
    admin && can("calendar") ? prisma.calendarEvent.findMany({ where: { userId, OR: [{ title: has }, { location: has }] }, orderBy: { startsAt: "desc" }, take, select: { id: true, title: true, location: true, startsAt: true } })
      .then((rows) => rows.map((e): SearchItem => ({ id: e.id, title: e.title, subtitle: e.location ?? "Event", date: e.startsAt.toISOString(), href: searchHref.event(e.id, e.startsAt) }))) : none,
    admin && can("vault") && (await isOpenFor(user.id)) ? prisma.vaultItem.findMany({ where: { userId, title: has }, orderBy: { title: "asc" }, take, select: { id: true, title: true, category: true } })
      .then((rows) => rows.map((v): SearchItem => ({ id: v.id, title: v.title, subtitle: `Vault · ${v.category}`, href: searchHref.vault(v.id) }))) : none,
  ]);

  const byDate = (a: SearchItem, b: SearchItem) => (b.date ?? "").localeCompare(a.date ?? "");
  return NextResponse.json({
    groups: grouped({
      transactions,
      accounts: interleave([spendingAccounts, bankAccounts, cards], PER_GROUP + 3),
      bills: interleave([subscriptions, bills], PER_GROUP + 3).sort(byDate),
      notes: interleave([notes, tasks, milestones, tickets], PER_GROUP * 2),
      people: contacts,
      trips,
      calendar: events,
      vault,
    }),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
