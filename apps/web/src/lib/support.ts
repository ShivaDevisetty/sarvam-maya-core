import { z } from "./zod";

// The in-app helpdesk: rules shared by /api/support and its screens, checked by npm run check:support.

export const MAX_OPEN_TICKETS = 20; // per person, and
export const MAX_TICKET_MESSAGES = 200; // per thread: Neon's free storage isn't a chat server
export const PRIORITIES = ["LOW", "NORMAL", "HIGH"] as const;

const content = z.string().trim().min(1, "Write a message").max(2000, "Keep a message under 2,000 characters");

export const newTicketSchema = z.object({
  subject: z.string().trim().min(1, "Add a subject").max(120),
  priority: z.enum(PRIORITIES).default("NORMAL"),
  content,
});
export const replySchema = z.object({ ticketId: z.string().trim().min(1), content });
export const patchSchema = z.object({
  ticketId: z.string().trim().min(1),
  status: z.enum(["OPEN", "RESOLVED"]).optional(),
  read: z.literal(true).optional(),
}).refine((body) => body.status || body.read, { message: "Nothing to change" });

// An admin sees every ticket; anyone else only their own. Not visible reads as not found.
export const canSeeTicket = (ticket: { userId: string }, viewerId: string, viewerIsAdmin: boolean) =>
  viewerIsAdmin || ticket.userId === viewerId;

// Unread: the newest message came from the other side, after this side last opened the thread.
export function isUnread(
  ticket: { userReadAt: Date | string; adminReadAt: Date | string | null },
  last: { senderRole: string; createdAt: Date | string } | undefined,
  viewerIsAdmin: boolean,
) {
  if (!last || (last.senderRole === "ADMIN") === viewerIsAdmin) return false;
  const readAt = viewerIsAdmin ? ticket.adminReadAt : ticket.userReadAt;
  return !readAt || new Date(last.createdAt) > new Date(readAt);
}

export type TicketDto = {
  id: string;
  subject: string;
  status: "OPEN" | "RESOLVED";
  priority: (typeof PRIORITIES)[number];
  updatedAt: string;
  preview: string;
  unread: boolean;
  user?: { name: string; email: string };
};
export type MessageDto = { id: string; senderRole: "ADMIN" | "MEMBER"; content: string; createdAt: string };
export type ThreadDto = { ticket: TicketDto; messages: MessageDto[] };
