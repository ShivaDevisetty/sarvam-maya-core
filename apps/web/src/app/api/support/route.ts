import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { zodMessage } from "@/lib/expensesServer";
import {
  canSeeTicket, isUnread, MAX_OPEN_TICKETS, MAX_TICKET_MESSAGES, newTicketSchema, patchSchema, replySchema, type TicketDto,
} from "@/lib/support";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const notFound = () => bad("Ticket not found", 404);

async function supportUser() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user?.id) return { error: bad("Unauthorized", 401) };
  if (!isAuthorizedUser(user.role)) return { error: bad("Forbidden", 403) };
  return { id: user.id, role: user.role as "ADMIN" | "MEMBER", admin: isAdmin(user.role) };
}

const ticketSelect = {
  id: true, userId: true, subject: true, status: true, priority: true, updatedAt: true, userReadAt: true, adminReadAt: true,
  user: { select: { name: true, email: true } },
  messages: { orderBy: { createdAt: "desc" as const }, take: 1, select: { senderRole: true, content: true, createdAt: true } },
};
type TicketRow = NonNullable<Awaited<ReturnType<typeof findTicket>>>;
const findTicket = (id: string) => prisma.supportTicket.findUnique({ where: { id }, select: ticketSelect });

// Only an admin gets the account's name and email.
function ticketDto(row: TicketRow, admin: boolean): TicketDto {
  const last = row.messages[0];
  return {
    id: row.id, subject: row.subject, status: row.status, priority: row.priority, updatedAt: row.updatedAt.toISOString(),
    preview: last?.content.slice(0, 120) ?? "", unread: isUnread(row, last, admin),
    ...(admin ? { user: row.user } : {}),
  };
}

// GET /api/support - tickets: all for an admin, your own otherwise. ?ticketId= adds that thread's messages.
export async function GET(req: NextRequest) {
  const auth = await supportUser();
  if (auth.error) return auth.error;

  const ticketId = req.nextUrl.searchParams.get("ticketId");
  if (ticketId) {
    const ticket = await findTicket(ticketId);
    if (!ticket || !canSeeTicket(ticket, auth.id, auth.admin)) return notFound();
    const messages = await prisma.supportMessage.findMany({
      where: { ticketId }, orderBy: { createdAt: "asc" }, select: { id: true, senderRole: true, content: true, createdAt: true },
    });
    return NextResponse.json({ ticket: ticketDto(ticket, auth.admin), messages });
  }

  const rows = await prisma.supportTicket.findMany({
    where: auth.admin ? {} : { userId: auth.id }, orderBy: { updatedAt: "desc" }, take: 200, select: ticketSelect,
  });
  return NextResponse.json({ tickets: rows.map((row) => ticketDto(row, auth.admin)) });
}

// POST /api/support { subject, content, priority? } opens a ticket; { ticketId, content } adds to one.
export async function POST(req: NextRequest) {
  const auth = await supportUser();
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => null);

  if (body?.ticketId) {
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return bad(zodMessage(parsed.error));
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: parsed.data.ticketId }, select: { userId: true, _count: { select: { messages: true } } },
    });
    if (!ticket || !canSeeTicket(ticket, auth.id, auth.admin)) return notFound();
    if (ticket._count.messages >= MAX_TICKET_MESSAGES) return bad("This thread is full. Please open a new ticket.", 403);

    const now = new Date();
    await prisma.supportTicket.update({
      where: { id: parsed.data.ticketId },
      data: {
        // A member writing again reopens the ticket.
        ...(auth.admin ? { adminReadAt: now } : { userReadAt: now, status: "OPEN" as const }),
        messages: { create: { senderId: auth.id, senderRole: auth.role, content: parsed.data.content } },
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsed = newTicketSchema.safeParse(body);
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const open = await prisma.supportTicket.count({ where: { userId: auth.id, status: "OPEN" } });
  if (open >= MAX_OPEN_TICKETS) return bad(`You have ${open} open tickets. Please wait for those to be answered.`, 403);

  const { subject, priority, content } = parsed.data;
  const ticket = await prisma.supportTicket.create({
    data: { userId: auth.id, subject, priority, messages: { create: { senderId: auth.id, senderRole: auth.role, content } } },
    select: { id: true },
  });
  return NextResponse.json(ticket, { status: 201 });
}

// PATCH /api/support { ticketId, status } admins only; { ticketId, read: true } marks a thread as opened.
export async function PATCH(req: NextRequest) {
  const auth = await supportUser();
  if (auth.error) return auth.error;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const { ticketId, status, read } = parsed.data;
  if (status && !auth.admin) return bad("Only an admin can change a ticket's status", 403);

  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { userId: true, updatedAt: true } });
  if (!ticket || !canSeeTicket(ticket, auth.id, auth.admin)) return notFound();

  const now = new Date();
  await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      ...(status ? { status } : {}),
      ...(read ? (auth.admin ? { adminReadAt: now } : { userReadAt: now }) : {}),
      ...(status ? {} : { updatedAt: ticket.updatedAt }), // opening a thread doesn't move it up the list
    },
  });
  return NextResponse.json({ ok: true });
}
