// End-to-end check of the helpdesk and member access against the running app, in the pipeline's test stage. Signs in
// as AUDIT_EMAIL / AUDIT_PASSWORD (an admin), invites two members, and checks who can read and change what.
const BASE = process.env.AUDIT_URL || "http://localhost:3000";
const adminEmail = process.env.AUDIT_EMAIL, adminPassword = process.env.AUDIT_PASSWORD;
if (!adminEmail || !adminPassword) { console.log("skip: set AUDIT_EMAIL / AUDIT_PASSWORD"); process.exit(0); }

let failed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`); if (!ok) failed++; };

const call = async (path, { method, json, cookie } = {}) => {
  const res = await fetch(BASE + path, {
    method: method ?? (json ? "POST" : "GET"), redirect: "manual",
    headers: { ...(json ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: json ? JSON.stringify(json) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null), location: res.headers.get("location") };
};

async function signIn(email, password) {
  const csrf = await fetch(`${BASE}/api/auth/csrf`);
  const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const { csrfToken } = await csrf.json();
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: csrfCookie },
    body: new URLSearchParams({ csrfToken, email, password, json: "true" }),
  });
  const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.includes("session-token"));
  if (!cookie) throw new Error(`sign-in failed for ${email}`);
  return cookie;
}

// Signed out.
for (const method of ["GET", "POST", "PATCH"]) {
  check(`${method} /api/support refuses without sign-in`, (await call("/api/support", { method, json: method === "GET" ? undefined : {} })).status === 401);
}

const admin = await signIn(adminEmail, adminPassword);
const stamp = Date.now();
async function member(name) {
  const { token } = (await call("/api/settings/users/invites", { json: { role: "MEMBER" }, cookie: admin })).body.invite;
  const email = `${name}${stamp}@test.local`, password = "member-pass-123456";
  const made = await call("/api/auth/register", { json: { inviteToken: token, name, email, password } });
  if (made.status !== 201) throw new Error(`register failed: ${JSON.stringify(made.body)}`);
  return { email, cookie: await signIn(email, password) };
}
const alice = await member("alice"), bob = await member("bob");

// Members can reach their pages now, and the rest of the API still refuses them.
for (const page of ["/expenses", "/fitness"]) {
  const res = await fetch(BASE + page, { redirect: "manual", headers: { Cookie: alice.cookie } });
  check(`member opens ${page}`, res.status === 200, `status ${res.status}`);
}
check("member still can't read notes", (await call("/api/notes", { cookie: alice.cookie })).status === 403);
check("member still can't read the vault", (await call("/api/vault/accounts", { cookie: alice.cookie })).status === 401);

// Opening a ticket.
check("subject is required", (await call("/api/support", { json: { subject: " ", content: "hi" }, cookie: alice.cookie })).status === 400);
const opened = await call("/api/support", { json: { subject: "More transactions please", content: "I hit my limit", priority: "HIGH" }, cookie: alice.cookie });
const ticketId = opened.body?.id;
check("member opens a ticket", opened.status === 201 && !!ticketId, JSON.stringify(opened.body));

// Privacy between members.
check("another member's list is empty", (await call("/api/support", { cookie: bob.cookie })).body.tickets.length === 0);
check("another member can't read the thread", (await call(`/api/support?ticketId=${ticketId}`, { cookie: bob.cookie })).status === 404);
check("another member can't reply", (await call("/api/support", { json: { ticketId, content: "hello" }, cookie: bob.cookie })).status === 404);
check("another member can't mark it read", (await call("/api/support", { method: "PATCH", json: { ticketId, read: true }, cookie: bob.cookie })).status === 404);

// Member view: no account details.
const own = (await call("/api/support", { cookie: alice.cookie })).body.tickets;
check("member sees their ticket", own.length === 1 && own[0].id === ticketId);
check("a member's view carries no user details", !("user" in own[0]));

// Admin view.
const inbox = async () => (await call("/api/support", { cookie: admin })).body.tickets.find((t) => t.id === ticketId);
const seen = await inbox();
check("admin sees every ticket with its account", seen?.user?.email === alice.email);
check("a new ticket is unread for admins", seen?.unread === true);
check("member can't resolve a ticket", (await call("/api/support", { method: "PATCH", json: { ticketId, status: "RESOLVED" }, cookie: alice.cookie })).status === 403);

// The bell: reaching this alert means the whole route ran, because a failure anywhere in it returns an empty list with a 200.
const bell = (await call("/api/notifications", { cookie: admin })).body.alerts;
check("the admin's bell shows the waiting ticket", bell.some((alert) => alert.title === "Support tickets waiting"), `${bell.length} alerts`);

// A conversation.
check("admin replies", (await call("/api/support", { json: { ticketId, content: "Raised to 3,000" }, cookie: admin })).status === 201);
check("the reply is unread for the member", (await call("/api/support", { cookie: alice.cookie })).body.tickets[0].unread === true);
check("the admin's own reply isn't unread for admins", (await inbox()).unread === false);
const thread = (await call(`/api/support?ticketId=${ticketId}`, { cookie: alice.cookie })).body;
check("the thread holds both messages in order", thread.messages.map((m) => m.senderRole).join() === "MEMBER,ADMIN");
check("messages carry no sender ids", !("senderId" in thread.messages[0]));
check("member marks it read", (await call("/api/support", { method: "PATCH", json: { ticketId, read: true }, cookie: alice.cookie })).status === 200);
check("then it isn't unread", (await call("/api/support", { cookie: alice.cookie })).body.tickets[0].unread === false);
check("the member's bell works", Array.isArray((await call("/api/notifications", { cookie: alice.cookie })).body.alerts));

// Status.
check("admin resolves", (await call("/api/support", { method: "PATCH", json: { ticketId, status: "RESOLVED" }, cookie: admin })).status === 200);
check("the status is saved", (await inbox()).status === "RESOLVED");
check("a member's reply reopens it", (await call("/api/support", { json: { ticketId, content: "One more thing" }, cookie: alice.cookie })).status === 201 && (await inbox()).status === "OPEN");
check("a missing ticket is not found", (await call("/api/support?ticketId=nope", { cookie: admin })).status === 404);

console.log(failed ? `\n${failed} check(s) failed` : "\nall support checks passed");
process.exit(failed ? 1 : 0);
