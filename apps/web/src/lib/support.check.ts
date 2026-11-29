// Helpdesk rules and who may open which pages: run with npm run check:support
import assert from "node:assert/strict";
import { cronIsLate, memberCanOpen, newPasswordProblem, quickAddFor, roleCanOpen } from "./admins";
import { canSeeTicket, isUnread, newTicketSchema, patchSchema, replySchema } from "./support";

// Tickets: an admin sees all, a member only their own.
assert.equal(canSeeTicket({ userId: "a" }, "a", false), true);
assert.equal(canSeeTicket({ userId: "a" }, "b", false), false);
assert.equal(canSeeTicket({ userId: "a" }, "b", true), true);

// Unread needs a newer message from the other side.
const at = (time: string) => new Date(`2026-10-30T${time}:00Z`);
const ticket = { userReadAt: at("10:00"), adminReadAt: at("10:00") };
assert.equal(isUnread(ticket, undefined, true), false);
assert.equal(isUnread(ticket, { senderRole: "MEMBER", createdAt: at("11:00") }, true), true, "a new member message is unread for admins");
assert.equal(isUnread(ticket, { senderRole: "MEMBER", createdAt: at("11:00") }, false), false, "your own message is never unread");
assert.equal(isUnread(ticket, { senderRole: "ADMIN", createdAt: at("11:00") }, false), true, "an admin reply is unread for the member");
assert.equal(isUnread(ticket, { senderRole: "ADMIN", createdAt: at("09:00") }, false), false, "opened after the reply");
assert.equal(isUnread({ ...ticket, adminReadAt: null }, { senderRole: "MEMBER", createdAt: at("09:00") }, true), true, "never opened by an admin");

// Input.
assert.equal(newTicketSchema.safeParse({ subject: "  ", content: "hi" }).success, false);
assert.equal(newTicketSchema.safeParse({ subject: "Help", content: "  " }).success, false);
assert.equal(newTicketSchema.parse({ subject: "Help", content: "hi" }).priority, "NORMAL");
assert.equal(newTicketSchema.safeParse({ subject: "Help", content: "hi", priority: "URGENT" }).success, false);
assert.equal(replySchema.safeParse({ ticketId: "t", content: "x".repeat(2001) }).success, false);
assert.equal(patchSchema.safeParse({ ticketId: "t" }).success, false, "a patch must change something");
assert.equal(patchSchema.safeParse({ ticketId: "t", status: "CLOSED" }).success, false);
assert.equal(patchSchema.safeParse({ ticketId: "t", read: true }).success, true);

// Pages a member may open.
assert.equal(memberCanOpen("/budget"), true, "every account has its own Budget (ADR 0019)");
assert.equal(memberCanOpen("/expenses"), true, "Spending's old address, which redirects to /budget");
assert.equal(memberCanOpen("/fitness"), true);
assert.equal(memberCanOpen("/vault"), false);
assert.equal(memberCanOpen("/dashboard"), true, "members have Home too, with their own widgets (ADR 0018)");
assert.equal(memberCanOpen("/account"), true);
assert.equal(memberCanOpen("/profile/journey"), true, "every member keeps their own journey");
assert.equal(memberCanOpen("/profile"), false, "only the journey, not a whole profile area");
assert.equal(memberCanOpen("/settings"), false);
assert.equal(memberCanOpen("/settings/users"), false);
assert.equal(memberCanOpen("/fitnessplus"), false, "a prefix of the name is not the page");

// What each role's own lists may link to.
assert.equal(roleCanOpen("ADMIN", "/vault"), true);
assert.equal(roleCanOpen("MEMBER", "/vault"), false);
assert.equal(roleCanOpen("MEMBER", "/budget?action=new"), true, "a query is not part of the page");
assert.equal(roleCanOpen("MEMBER", "/settings?section=data#export"), false);

// The quick-add sheet: a member is never offered a page they can't open.
assert.deepEqual(quickAddFor("ADMIN").map((action) => action.event), ["expense:new", "expense:quick", "fitness:weight", "vault:new"]);
assert.deepEqual(quickAddFor("MEMBER").map((action) => action.event), ["expense:new", "expense:quick", "fitness:weight"]);

// A cron counts as stopped after 36 hours without a run, or with none at all.
const hour = 3_600_000, now = Date.parse("2026-11-05T12:00:00Z");
assert.equal(cronIsLate(null, now), true, "never ran");
assert.equal(cronIsLate(new Date(now - 25 * hour).toISOString(), now), false, "yesterday's run, an hour late");
assert.equal(cronIsLate(new Date(now - 37 * hour).toISOString(), now), true, "a day missed");

// New passwords.
assert.equal(newPasswordProblem("current-one", "new-enough"), null);
assert.match(newPasswordProblem("current-one", "short7c") ?? "", /at least 8/, "seven characters is too short");
assert.equal(newPasswordProblem("current-one", "12345678"), null, "eight characters is enough");
assert.match(newPasswordProblem("same-password", "same-password") ?? "", /different/);

console.log("support: all checks pass");
