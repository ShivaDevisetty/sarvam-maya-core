// End-to-end check of the helpdesk and member access against the running app, in the pipeline's test stage. Signs in
// as AUDIT_EMAIL / AUDIT_PASSWORD (an admin), invites two members, and checks who can read and change what.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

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

async function signIn(email, password, extraCookie) {
  const csrf = await fetch(`${BASE}/api/auth/csrf`);
  const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const { csrfToken } = await csrf.json();
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: [csrfCookie, extraCookie].filter(Boolean).join("; ") },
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
check("account recovery refuses everyone when no key is set up", (await fetch(`${BASE}/api/recover`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "x".repeat(32), password: "new-password-123" }) })).status === 503);
check("sign-in ignores capitals and spaces in the email", await signIn(` ${adminEmail[0].toUpperCase()}${adminEmail.slice(1)} `, adminPassword).then(() => true, () => false));
const stamp = Date.now();
async function member(name) {
  const { token } = (await call("/api/settings/users/invites", { json: { role: "MEMBER" }, cookie: admin })).body.invite;
  const email = `${name}${stamp}@test.local`, password = "member-pass-123456";
  const made = await call("/api/auth/register", { json: { inviteToken: token, name, email, password } });
  if (made.status !== 201) throw new Error(`register failed: ${JSON.stringify(made.body)}`);
  const { id } = (await call("/api/settings/users", { cookie: admin })).body.users.find((u) => u.email === email);
  return { id, name, email, password, cookie: await signIn(email, password) };
}
const alice = await member("alice"), bob = await member("bob");

// Members can reach their pages now, and the rest of the API still refuses them.
for (const page of ["/budget", "/dashboard", "/fitness", "/profile/journey"]) {
  const res = await fetch(BASE + page, { redirect: "manual", headers: { Cookie: alice.cookie } });
  check(`member opens ${page}`, res.status === 200, `status ${res.status}`);
}
// The server keeps a member off every other page, before any of it renders ((dashboard)/layout.tsx).
for (const page of ["/vault", "/notes", "/settings"]) {
  const res = await fetch(BASE + page, { redirect: "manual", headers: { Cookie: alice.cookie } });
  check(`member is sent from ${page} to their own pages`, res.status === 307 && new URL(res.headers.get("location") ?? "", BASE).pathname === "/budget", `status ${res.status}`);
}
// Spending's old address lands on the same tab of Budget (ADR 0019).
const oldSpending = await fetch(BASE + "/expenses?tab=reports&month=2026-03", { redirect: "manual", headers: { Cookie: alice.cookie } });
check("/expenses redirects to Budget's tab", oldSpending.status === 307 && oldSpending.headers.get("location") === "/budget?month=2026-03&tab=all-spending", `${oldSpending.status} ${oldSpending.headers.get("location")}`);

// Budget: each member keeps their own subscriptions, scheduled bills and loans; the rest of Net Worth stays the admin's.
const aliceSub = await call("/api/budget/subscriptions", { json: { name: "Smoke member subscription", amount: 5, currency: "USD", billingCycle: "monthly", nextRenewal: "2030-01-01" }, cookie: alice.cookie });
check("a member adds their own subscription", aliceSub.status === 201, `${aliceSub.status} ${JSON.stringify(aliceSub.body)}`);
const bobSubs = await call("/api/budget/subscriptions", { cookie: bob.cookie });
check("another member doesn't see it", bobSubs.status === 200 && Array.isArray(bobSubs.body) && !bobSubs.body.some((row) => row.id === aliceSub.body?.id));
check("nor can they delete it", (await call(`/api/budget/subscriptions?id=${encodeURIComponent(aliceSub.body?.id ?? "")}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
check("its owner can", (await call(`/api/budget/subscriptions?id=${encodeURIComponent(aliceSub.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
const aliceLoan = await call("/api/banking/loans", { json: { lender: "Smoke Bank", loanType: "personal", currency: "USD", currentBalance: 100 }, cookie: alice.cookie });
check("a member adds their own loan", aliceLoan.status === 201, `${aliceLoan.status} ${JSON.stringify(aliceLoan.body)}`);
const bobLoans = await call("/api/banking/loans", { cookie: bob.cookie });
check("another member doesn't see it", bobLoans.status === 200 && Array.isArray(bobLoans.body) && !bobLoans.body.some((row) => row.id === aliceLoan.body?.id));
check("nor can they delete it", (await call(`/api/banking/loans?id=${encodeURIComponent(aliceLoan.body?.id ?? "")}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
check("its owner can", (await call(`/api/banking/loans?id=${encodeURIComponent(aliceLoan.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
for (const section of ["accounts", "cards", "investments", "live", "legacy-transactions"]) check(`a member is refused /api/banking/${section}`, (await call(`/api/banking/${section}`, { cookie: alice.cookie })).status === 403);

// Budgets with periods and several categories, goals, and money owed and lent (ADR 0019 release 2), each member on
// their own.
const today = new Date().toISOString().slice(0, 10);
const wallet = await call("/api/expenses/accounts", { json: { name: `Smoke wallet ${stamp}`, currency: "USD" }, cookie: alice.cookie });
const food = await call("/api/expenses/categories", { json: { name: `Smoke food ${stamp}`, group: "Food & dining" }, cookie: alice.cookie });
const fun = await call("/api/expenses/categories", { json: { name: `Smoke fun ${stamp}`, group: "Leisure" }, cookie: alice.cookie });
check("a member adds an account and two categories", wallet.status === 201 && food.status === 201 && fun.status === 201, `${wallet.status} ${food.status} ${fun.status}`);
check("a member can't link a Cashflow account to Wealth records they don't have", (await call(`/api/expenses/accounts/${encodeURIComponent(wallet.body?.id ?? "x")}`, { method: "PATCH", json: { includeInWealth: true, wealthLinkRef: "accounts:not-theirs" }, cookie: alice.cookie })).status === 400);
for (const [categoryId, amount] of [[food.body?.id, 12.5], [fun.body?.id, 7.5]]) {
  const tx = await call("/api/expenses/transactions", { json: { type: "EXPENSE", description: "Smoke spend", currency: "USD", amount, date: today, accountId: wallet.body?.id, categoryId }, cookie: alice.cookie });
  check(`a member logs ${amount}`, tx.status === 201, `${tx.status} ${JSON.stringify(tx.body)}`);
}
const week = await call("/api/expenses/budgets", { json: { name: "Smoke week", categoryIds: [food.body?.id, fun.body?.id], currency: "USD", amount: 100, period: "WEEKLY" }, cookie: alice.cookie });
check("a member adds a weekly budget over two categories", week.status === 201, `${week.status} ${JSON.stringify(week.body)}`);
const aliceBudgets = await call(`/api/expenses/budgets?today=${today}`, { cookie: alice.cookie });
const listed = Array.isArray(aliceBudgets.body) ? aliceBudgets.body.find((b) => b.id === week.body?.id) : null;
check("its week counts both categories", listed?.current?.spent === 20 && listed?.history?.length === 6, JSON.stringify(listed));

// A CSV export neutralises text a spreadsheet would run as a formula (lib/csvCell.ts), in its own category so the
// budgets and goals checked here keep their totals.
const csvCategory = await call("/api/expenses/categories", { json: { name: `Smoke csv ${stamp}`, group: "Other" }, cookie: alice.cookie });
const formulaTx = await call("/api/expenses/transactions", { json: { type: "EXPENSE", description: "=1+1 smoke", currency: "USD", amount: 1, date: today, accountId: wallet.body?.id, categoryId: csvCategory.body?.id }, cookie: alice.cookie });
const exported = await (await fetch(`${BASE}/api/expenses/export?format=csv`, { headers: { Cookie: alice.cookie } })).text();
check("a CSV export neutralises a formula cell", formulaTx.status === 201 && exported.includes("'=1+1 smoke") && !exported.includes(",=1+1 smoke"), `${formulaTx.status}`);
check("an export with a bad date is refused, not a server error", (await call("/api/expenses/export?format=csv&from=garbage", { cookie: alice.cookie })).status === 400);
check("the CSV smoke transaction is removed again", (await call(`/api/expenses/transactions/${encodeURIComponent(formulaTx.body?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);

// B2 and B3: an account in one of the newer currencies, a Quick Expense with a payment method and an encrypted
// reference, and its save key: the same key again returns the same transaction instead of a second one. Bob sees none
// of it. B4: Alice's statement reconciliation for that account, which Bob can't read or reopen. All removed again.
const cad = await call("/api/expenses/accounts", { json: { name: `Smoke CAD ${stamp}`, currency: "CAD" }, cookie: alice.cookie });
check("an account can be kept in CAD", cad.status === 201 && cad.body?.currency === "CAD", `${cad.status}`);
const quick = { type: "EXPENSE", description: "Smoke quick", currency: "CAD", amount: 25, date: today, accountId: cad.body?.id, categoryId: csvCategory.body?.id, paymentMethod: "Interac e-Transfer", paymentRef: "SMOKE-REF-1", clientKey: `smoke${stamp}`.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) };
const first = await call("/api/expenses/transactions", { json: quick, cookie: alice.cookie });
const again = await call("/api/expenses/transactions", { json: quick, cookie: alice.cookie });
check("a Quick Expense saves with its payment method and reference", first.status === 201 && first.body?.paymentMethod === "Interac e-Transfer" && first.body?.paymentRefHint === "••••EF-1" && !JSON.stringify(first.body).includes("SMOKE-REF"), `${first.status} ${JSON.stringify(first.body)}`);
check("the same save key saves once", again.status === 200 && again.body?.id === first.body?.id, `${again.status}`);
const cadRows = (await call(`/api/expenses/transactions?currency=CAD&accountId=${encodeURIComponent(cad.body?.id ?? "x")}`, { cookie: alice.cookie })).body;
check("one transaction, its reference masked", Array.isArray(cadRows) && cadRows.length === 1 && cadRows[0].paymentRefHint === "••••EF-1" && !JSON.stringify(cadRows).includes("SMOKE-REF"), JSON.stringify(cadRows));
const refPath = `/api/expenses/transactions/${encodeURIComponent(first.body?.id ?? "x")}`;
check("its owner can ask for the whole reference", (await call(refPath, { cookie: alice.cookie })).body?.paymentRef === "SMOKE-REF-1");
check("another member can't", (await call(refPath, { cookie: bob.cookie })).status === 404);
check("nor someone signed out", (await call(refPath)).status === 401);
const exportText = async (query) => (await fetch(`${BASE}/api/expenses/export?${query}`, { headers: { Cookie: alice.cookie } })).text();
for (const format of ["csv", "json"]) {
  const plain = await exportText(`format=${format}`), asked = await exportText(`format=${format}&references=1`);
  check(`a ${format} export has the payment method, and the reference only when asked`, plain.includes("Interac e-Transfer") && !plain.includes("SMOKE-REF") && asked.includes("SMOKE-REF-1"));
}
const patchQuick = (over) => call(refPath, { method: "PATCH", json: { ...quick, clientKey: undefined, paymentRef: undefined, ...over }, cookie: alice.cookie });
check("an edit that leaves the reference out keeps it", (await patchQuick({ paymentMethod: "Interac Debit" })).body?.paymentRefHint === "••••EF-1");
check("an edit can remove it", (await patchQuick({ paymentRef: null })).body?.paymentRefHint === null);
const bobRows = (await call("/api/expenses/transactions?currency=CAD", { cookie: bob.cookie })).body;
check("another member doesn't see it", Array.isArray(bobRows) && !bobRows.some((row) => row.id === first.body?.id));
check("a bad save key is refused", (await call("/api/expenses/transactions", { json: { ...quick, clientKey: "bad key!" }, cookie: alice.cookie })).status === 400);

const reconcile = (json, cookie = alice.cookie) => call("/api/expenses/reconciliations", { method: "POST", json, cookie });
const statement = { accountId: cad.body?.id, periodEnd: today };
const off = await reconcile({ ...statement, statementBalance: 0, confirm: true });
check("a statement that differs can't be confirmed, and the expense is offered as the reason", off.status === 409 && off.body?.difference === 25 && off.body?.candidates?.[0]?.id === first.body?.id, `${off.status} ${JSON.stringify(off.body)}`);
const bothAtOnce = await Promise.all([1, 2, 3].map(() => reconcile({ ...statement, statementBalance: -25, confirm: true })));
check("confirming at the same moment never fails", bothAtOnce.every((r) => r.status === 201), bothAtOnce.map((r) => r.status).join(" "));
const match = await reconcile({ ...statement, statementBalance: -25, confirm: true });
check("a matching statement is confirmed", match.status === 201 && match.body?.difference === 0, `${match.status} ${JSON.stringify(match.body)}`);
check("confirming the same date again keeps one record", (await reconcile({ ...statement, statementBalance: -25, confirm: true })).status === 201);
const history = async (cookie = alice.cookie) => call(`/api/expenses/reconciliations?accountId=${encodeURIComponent(cad.body?.id ?? "x")}`, { cookie });
const before = (await history()).body?.history ?? [];
check("the period is listed once, not needing review", before.length === 1 && before[0].needsReview === false, JSON.stringify(before));
check("another member can't read it", (await history(bob.cookie)).status === 404);
const around = (cookie) => call(`/api/expenses/batch?accountId=${encodeURIComponent(cad.body?.id ?? "x")}&from=${today}&to=${today}&around=1`, { cookie });
const near = (await around(alice.cookie)).body;
check("the import preview gets the account's own nearby transactions", Array.isArray(near) && near.some((row) => row.description === "Smoke quick") && near.every((row) => !("paymentRefEnc" in row)), JSON.stringify(near));
check("another member can't read them", (await around(bob.cookie)).status === 400);
check("another member can't check against it", (await reconcile({ ...statement, statementBalance: -25 }, bob.cookie)).status === 404);
check("another member can't reopen it", (await call(`/api/expenses/reconciliations?id=${encodeURIComponent(before[0]?.id ?? "x")}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
check("the Quick Expense is removed again", (await call(`/api/expenses/transactions/${encodeURIComponent(first.body?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
check("a changed earlier transaction marks the period for review", (await history()).body?.history?.[0]?.needsReview === true);
check("the owner reopens it", (await call(`/api/expenses/reconciliations?id=${encodeURIComponent(before[0]?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
// ADR 0027: reopening keeps the history. Three confirmings sent at once and a retry are one event; a reopening says what changed.
const trail = (await history()).body?.events ?? [];
check("the history has the confirming and the reopening", trail.map((e) => e.event).join() === "REOPENED,CONFIRMED", JSON.stringify(trail));
check("the history keeps the balances", trail[1]?.statementBalance === -25 && trail[1]?.appBalance === -25 && trail[0]?.appBalance === 0, JSON.stringify(trail));
check("the period itself is open again", (await history()).body?.history.length === 0);
check("another member can't read the history", (await history(bob.cookie)).status === 404);
check("reopening it twice is refused", (await call(`/api/expenses/reconciliations?id=${encodeURIComponent(before[0]?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie })).status === 404);
check("and adds nothing", ((await history()).body?.events ?? []).length === trail.length);
await reconcile({ ...statement, statementBalance: 0, confirm: true }); // the Quick Expense is gone, so the account is at zero
const late = await call("/api/expenses/transactions", { json: { type: "EXPENSE", description: "Smoke late", currency: "CAD", amount: 5, date: statement.periodEnd, accountId: statement.accountId, categoryId: food.body?.id }, cookie: alice.cookie });
const again2 = (await history()).body?.history[0];
check("the late transaction puts the period up for review", late.status === 201 && again2?.needsReview === true, JSON.stringify([late.body, again2]));
await call(`/api/expenses/reconciliations?id=${encodeURIComponent(again2?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie });
const trail2 = (await history()).body?.events ?? [];
check("the reopening counts what was added since", trail2[0]?.event === "REOPENED" && trail2[0]?.changes === 1 && trail2[0]?.appBalance === -5, JSON.stringify(trail2[0]));
await call(`/api/expenses/transactions/${late.body?.id}`, { method: "DELETE", cookie: alice.cookie });
check("the CAD account is removed again", (await call(`/api/expenses/accounts/${encodeURIComponent(cad.body?.id ?? "x")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);

// A browser on another site can't change anything, signed in or not (middleware.ts, lib/originGuard.ts); the same
// request without the browser's header (the Flutter app, curl) still reaches the route and its own checks.
// Signed out, the route itself answers 401, so a 403 can only come from the middleware.
const crossSite = (site, cookie) => fetch(`${BASE}/api/notes`, { method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...(site ? { "Sec-Fetch-Site": site } : {}) }, body: JSON.stringify({ title: "Smoke cross-site" }) });
check("a cross-site POST is refused before the route", (await crossSite("cross-site")).status === 403);
check("a same-site POST (a sibling subdomain) is refused too", (await crossSite("same-site")).status === 403);
check("a same-origin POST still reaches the route", (await crossSite("same-origin")).status === 401);
check("a POST without the header still reaches the route", (await crossSite(null)).status === 401);
const signedInCrossSite = await crossSite("cross-site", alice.cookie);
check("signed in, a cross-site POST gets the middleware's refusal", signedInCrossSite.status === 403 && (await signedInCrossSite.json()).error?.startsWith("Requests from other sites"));
check("a budget can't use another member's category", (await call("/api/expenses/budgets", { json: { name: "Smoke stolen", categoryIds: [food.body?.id], currency: "USD", amount: 5 }, cookie: bob.cookie })).status === 400);
check("another member doesn't see the budget", (await call(`/api/expenses/budgets?today=${today}`, { cookie: bob.cookie })).body?.every?.((b) => b.id !== week.body?.id) === true);
check("nor can they delete it", (await call(`/api/expenses/budgets?id=${encodeURIComponent(week.body?.id ?? "")}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
const goal = await call("/api/expenses/goals", { json: { name: "Smoke trip", targetAmount: 1000, startAmount: 100, currency: "USD", categoryId: fun.body?.id }, cookie: alice.cookie });
check("a goal linked to a category counts its transactions", goal.status === 201 && goal.body?.saved === 107.5, `${goal.status} ${JSON.stringify(goal.body)}`);
check("a goal can't link another member's category", (await call("/api/expenses/goals", { json: { name: "Smoke stolen", targetAmount: 5, currency: "USD", categoryId: fun.body?.id }, cookie: bob.cookie })).status === 400);
check("another member doesn't see the goal", (await call("/api/expenses/goals", { cookie: bob.cookie })).body?.every?.((g) => g.id !== goal.body?.id) === true);
check("nor can they delete it", (await call(`/api/expenses/goals?id=${encodeURIComponent(goal.body?.id ?? "")}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
check("its owner can", (await call(`/api/expenses/goals?id=${encodeURIComponent(goal.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
const owed = await call("/api/banking/cashflow", { json: { direction: "RECEIVABLE", person: "Smoke Sam", amount: 50, currency: "USD" }, cookie: alice.cookie });
check("a member records money they lent", owed.status === 201, `${owed.status} ${JSON.stringify(owed.body)}`);
check("another member doesn't see it", (await call("/api/banking/cashflow", { cookie: bob.cookie })).body?.every?.((row) => row.id !== owed.body?.id) === true);
check("nor can they record a repayment on it", (await call(`/api/banking/cashflow/${encodeURIComponent(owed.body?.id ?? "")}/payments`, { json: { amount: 10, paidOn: today }, cookie: bob.cookie })).status === 404);
check("its owner records a repayment", (await call(`/api/banking/cashflow/${encodeURIComponent(owed.body?.id ?? "")}/payments`, { json: { amount: 10, paidOn: today }, cookie: alice.cookie })).status === 201);
check("and deletes it", (await call(`/api/banking/cashflow?id=${encodeURIComponent(owed.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);

// Interest, loan payments and proof (ADR 0020).
const monthsAgo = (n) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10); };
const vaddi = await call("/api/banking/cashflow", { json: { direction: "RECEIVABLE", person: "Smoke Raju", amount: 1000, currency: "INR", startDate: monthsAgo(2), interestStyle: "IN_MONTHLY", interestRate: 2, interestRollover: "SIMPLE" }, cookie: alice.cookie });
check("a member lends at 2% a month, and what's owed includes the interest", vaddi.status === 201 && vaddi.body?.outstanding > 1000, `${vaddi.status} ${JSON.stringify(vaddi.body)}`);
check("interest needs a rate", (await call("/api/banking/cashflow", { json: { direction: "RECEIVABLE", person: "Smoke", amount: 10, currency: "USD", interestStyle: "US_APR" }, cookie: alice.cookie })).status === 400);
check("a payment can't be more than what's owed", (await call(`/api/banking/cashflow/${encodeURIComponent(vaddi.body?.id ?? "")}/payments`, { json: { amount: 5000, paidOn: today }, cookie: alice.cookie })).status === 400);
check("a payment can't claim a file that wasn't uploaded", (await call(`/api/banking/cashflow/${encodeURIComponent(vaddi.body?.id ?? "")}/payments`, { json: { amount: 20, paidOn: today, fileIds: ["not-a-file"] }, cookie: alice.cookie })).status === 400);
check("another member can't attach files to it", (await call("/api/banking/attachments", { json: { parent: "cashflow", parentId: vaddi.body?.id, fileIds: ["not-a-file"] }, cookie: bob.cookie })).status === 404);
check("nor take a file off one", (await call("/api/banking/attachments?id=not-theirs", { method: "DELETE", cookie: bob.cookie })).status === 404);
check("its owner deletes it", (await call(`/api/banking/cashflow?id=${encodeURIComponent(vaddi.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
const termLoan = await call("/api/banking/loans", { json: { lender: "Smoke Finance", loanType: "auto", currency: "USD", originalAmount: 1200, currentBalance: 1200, startDate: monthsAgo(1), endDate: monthsAgo(-11), interestStyle: "NONE" }, cookie: alice.cookie });
check("a member adds a loan with a term", termLoan.status === 201, `${termLoan.status} ${JSON.stringify(termLoan.body)}`);
check("another member can't pay into it", (await call(`/api/banking/loans/${encodeURIComponent(termLoan.body?.id ?? "")}/payments`, { json: { amount: 100, paidOn: today }, cookie: bob.cookie })).status === 404);
const emiPaid = await call(`/api/banking/loans/${encodeURIComponent(termLoan.body?.id ?? "")}/payments`, { json: { amount: 100, paidOn: today, note: "Smoke EMI" }, cookie: alice.cookie });
check("an EMI lowers the loan's balance from its payments", emiPaid.status === 201 && emiPaid.body?.currentBalance === 1100 && emiPaid.body?.payments?.length === 1, `${emiPaid.status} ${JSON.stringify(emiPaid.body)}`);
check("its payment can be removed", (await call(`/api/banking/loans/${encodeURIComponent(termLoan.body?.id ?? "")}/payments/${encodeURIComponent(emiPaid.body?.payments?.[0]?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);
check("and the loan deleted", (await call(`/api/banking/loans?id=${encodeURIComponent(termLoan.body?.id ?? "")}`, { method: "DELETE", cookie: alice.cookie })).status === 200);

// Sample data (ADR 0019 release 3): per account, loaded once, cleared without touching the account's own records.
check("sample data starts off", (await call("/api/expenses/sample", { cookie: alice.cookie })).body?.on === false);
check("a member loads sample data", (await call("/api/expenses/sample", { json: { today }, cookie: alice.cookie })).status === 201);
check("loading again changes nothing", (await call("/api/expenses/sample", { json: { today }, cookie: alice.cookie })).status === 200);
const sampleBudgets = await call(`/api/expenses/budgets?today=${today}`, { cookie: alice.cookie });
check("the sample budgets are there", Array.isArray(sampleBudgets.body) && sampleBudgets.body.some((b) => b.name === "Sample food" && b.current.spent > 0), JSON.stringify(sampleBudgets.body?.map?.((b) => [b.name, b.current?.spent])));
check("another member's sample data is still off", (await call("/api/expenses/sample", { cookie: bob.cookie })).body?.on === false);
check("another member's clear leaves it", (await call("/api/expenses/sample", { method: "DELETE", cookie: bob.cookie })).status === 200 && (await call("/api/expenses/sample", { cookie: alice.cookie })).body?.on === true);
check("its owner clears it", (await call("/api/expenses/sample", { method: "DELETE", cookie: alice.cookie })).body?.on === false);
const afterClear = await call("/api/expenses/accounts", { cookie: alice.cookie });
check("clearing keeps the member's own account and removes the sample ones", Array.isArray(afterClear.body) && afterClear.body.some((a) => a.id === wallet.body?.id) && !afterClear.body.some((a) => a.name.startsWith("Sample ")));
check("…and the member's own budget", (await call(`/api/expenses/budgets?today=${today}`, { cookie: alice.cookie })).body?.some?.((b) => b.id === week.body?.id) === true);
await call("/api/expenses/accounts", { json: { name: "Sample checking", currency: "USD" }, cookie: bob.cookie });
check("a name the sample needs is reported, not overwritten", (await call("/api/expenses/sample", { json: { today }, cookie: bob.cookie })).status === 409);
// Wealth's old transactions move into Cashflow (ADR 0021): one name used for money in and out becomes two categories,
// a second move finds nothing, rows in other currencies stay behind until deleted.
{
  const salary = `Smoke salary ${stamp}`;
  const made = await Promise.all([
    call("/api/banking/transactions", { json: { type: "income", date: today, amount: 100, currency: "USD", category: salary }, cookie: admin }),
    call("/api/banking/transactions", { json: { type: "expense", date: today, amount: 25, currency: "USD", category: salary }, cookie: admin }),
    call("/api/banking/transactions", { json: { type: "expense", date: today, amount: 9, currency: "EUR", category: salary, merchant: "Smoke café" }, cookie: admin }),
  ]);
  check("the admin can still add old Wealth rows for the move test", made.every((r) => r.status === 201), made.map((r) => r.status).join(","));
  const eurId = made[2].body?.id;
  const usd = (await call("/api/expenses/accounts", { json: { name: `Smoke move USD ${stamp}`, currency: "USD" }, cookie: admin })).body?.id;
  const inr = (await call("/api/expenses/accounts", { json: { name: `Smoke move INR ${stamp}`, currency: "INR" }, cookie: admin })).body?.id;
  const before = (await call("/api/banking/legacy-transactions", { cookie: admin })).body;
  check("the move lists the EUR row as staying behind", before?.unsupported?.includes("EUR") && before.left.some((r) => r.id === eurId), JSON.stringify(before?.unsupported));
  const moved = await call("/api/banking/legacy-transactions", { json: { accounts: { USD: usd, INR: inr } }, cookie: admin });
  check("the admin moves the USD and INR rows", moved.status === 200 && moved.body.moved >= 2, `${moved.status} ${JSON.stringify(moved.body)}`);
  const cats = ((await call("/api/expenses/categories", { cookie: admin })).body ?? []).map((c) => c.name);
  check("one name for money in and out becomes two categories", cats.includes(salary) && (cats.includes(`${salary} (out)`) || cats.includes(`${salary} (in)`)), cats.filter((n) => n.startsWith("Smoke salary")).join(" | "));
  check("a second move finds nothing to copy", (await call("/api/banking/legacy-transactions", { json: { accounts: { USD: usd, INR: inr } }, cookie: admin })).body?.moved === 0);
  const after = (await call("/api/banking/legacy-transactions", { cookie: admin })).body;
  check("only rows in other currencies are left", after?.rows === Object.entries(after?.currencies ?? {}).filter(([c]) => c !== "USD" && c !== "INR").reduce((n, [, v]) => n + v, 0));
  check("the EUR row can be deleted", (await call(`/api/banking/transactions?id=${encodeURIComponent(eurId ?? "x")}`, { method: "DELETE", cookie: admin })).status < 300);
  check("a loan account can't count live in Wealth", (await call(`/api/expenses/accounts/${encodeURIComponent((await call("/api/expenses/accounts", { json: { name: `Smoke loan ${stamp}`, currency: "USD", kind: "LOAN" }, cookie: admin })).body?.id ?? "x")}`, { method: "PATCH", json: { includeInWealth: true }, cookie: admin })).status === 400);
  const live = await call(`/api/expenses/accounts/${encodeURIComponent(usd ?? "x")}`, { method: "PATCH", json: { includeInWealth: true }, cookie: admin });
  check("a bank account counts live in Wealth", live.status === 200 && (await call("/api/banking/live", { cookie: admin })).body?.some((a) => a.id === usd && a.section === "accounts"));
}

// Calendar's private feed (ADR 0022): members are refused; the admin's link serves an iCalendar file with their events;
// a new link stops the old one; turned off, it's gone.
{
  check("a member is refused Calendar's feed link", [401, 403].includes((await call("/api/calendar/feed", { cookie: alice.cookie })).status));
  const event = await call("/api/calendar", { json: { title: `Smoke feed ${stamp}`, startsAt: `${today}T09:00:00.000Z`, endsAt: `${today}T10:00:00.000Z` }, cookie: admin });
  const made = await call("/api/calendar/feed", { json: { timeZone: "Asia/Kolkata" }, cookie: admin });
  const path = (url) => { try { return new URL(url).pathname; } catch { return "/api/calendar/feed/x.ics"; } };
  const first = path(made.body?.feed?.url);
  check("the admin makes a feed link", made.status === 200 && /^\/api\/calendar\/feed\/[A-Za-z0-9_-]{32}\.ics$/.test(first), `${made.status} ${first}`);
  const ics = await fetch(BASE + first);
  const text = await ics.text();
  check("the link serves an iCalendar file without signing in", ics.status === 200 && (ics.headers.get("content-type") ?? "").startsWith("text/calendar") && text.startsWith("BEGIN:VCALENDAR"), `${ics.status} ${ics.headers.get("content-type")}`);
  check("it holds the admin's event", event.status < 300 && text.includes(`SUMMARY:Smoke feed ${stamp}`));
  check("it leaves holidays out", !/SUMMARY:(Christmas|Thanksgiving)/.test(text));
  const narrowed = await call("/api/calendar/feed", { method: "PATCH", json: { layers: ["bills"] }, cookie: admin });
  check("the admin can leave events out", narrowed.status === 200 && !(await (await fetch(BASE + first)).text()).includes(`Smoke feed ${stamp}`));
  check("a list of unknown calendars is refused", (await call("/api/calendar/feed", { method: "PATCH", json: { layers: ["holidays"] }, cookie: admin })).status === 400);
  const second = path((await call("/api/calendar/feed", { json: {}, cookie: admin })).body?.feed?.url);
  check("a new link stops the old one", second !== first && (await fetch(BASE + first)).status === 404 && (await fetch(BASE + second)).status === 200);
  check("turned off, the link is gone", (await call("/api/calendar/feed", { method: "DELETE", cookie: admin })).status === 200 && (await fetch(BASE + second)).status === 404);
}

check("the admin still opens /vault", (await fetch(BASE + "/vault", { redirect: "manual", headers: { Cookie: admin } })).status === 200);

// Register answers the same for an email that has an account, uses the invite up, and makes no second account.
{
  const usersBefore = (await call("/api/settings/users", { cookie: admin })).body.users.length;
  const { token } = (await call("/api/settings/users/invites", { json: { role: "MEMBER" }, cookie: admin })).body.invite;
  const again = await call("/api/auth/register", { json: { inviteToken: token, name: "alice", email: alice.email, password: "someone-elses-pass" } });
  check("register answers the same for an email that has an account", again.status === 201 && Object.keys(again.body ?? {}).sort().join() === "message,success", `${again.status} ${JSON.stringify(again.body)}`);
  check("and makes no second account", (await call("/api/settings/users", { cookie: admin })).body.users.length === usersBefore);
  check("and uses the invite up", (await call("/api/auth/register", { json: { inviteToken: token, name: "x2", email: `x2${stamp}@test.local`, password: "member-pass-123456" } })).status === 400);
  check("and the owner's password still works", await signIn(alice.email, alice.password).then(() => true, () => false));
}
check("member still can't read notes", (await call("/api/notes", { cookie: alice.cookie })).status === 403);
check("member still can't read the vault", (await call("/api/vault/accounts", { cookie: alice.cookie })).status === 401);

// The vault key (ADR 0014): the server takes only sealed values and an unlock proof, never a master password once set
// up. The sealed values here are random bytes of the right sizes: the server can't open them either way.
{
  const b64 = (n) => Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString("base64");
  // Opening the vault sets an httpOnly vault_unlocked cookie; keep it between calls, as a browser does.
  let vaultCookie = "";
  const vault = async (path, method = "GET", json) => {
    const res = await fetch(`${BASE}/api/vault${path}`, {
      method, redirect: "manual",
      headers: { ...(json ? { "Content-Type": "application/json" } : {}), Cookie: [admin, vaultCookie].filter(Boolean).join("; ") },
      body: json ? JSON.stringify(json) : undefined,
    });
    const set = res.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.startsWith("vault_unlocked="));
    if (set !== undefined) vaultCookie = set === "vault_unlocked=" ? "" : set;
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  check("a member can't read the vault key", (await call("/api/vault/key", { cookie: alice.cookie })).status === 401);
  const fresh = await vault("/key");
  check("a new vault has no key yet", fresh.status === 200 && fresh.body.setUp === false && fresh.body.legacy === false, JSON.stringify(fresh.body));
  check("a vault with no master password can't be opened", (await vault("/unlock", "POST", { masterPassword: "anything-at-all" })).status === 409);
  const record = { salt: b64(16), iterations: 600000, wrappedKey: b64(48), wrappedKeyIv: b64(12), recoveryKey: b64(48), recoveryKeyIv: b64(12), authSealed: b64(60), authIv: b64(12) };
  const auth = b64(32);
  check("a weak key derivation is refused", (await vault("/key", "POST", { record: { ...record, iterations: 1000 }, auth })).status === 400);
  check("the key is set up", (await vault("/key", "POST", { record, auth })).status === 201);
  check("a second setup is refused", (await vault("/key", "POST", { record, auth })).status === 409);
  const stored = await vault("/key");
  check("the key comes back as stored, sealed", stored.body.setUp === true && stored.body.record.wrappedKey === record.wrappedKey && !("auth" in stored.body.record));
  await vault("/lock", "POST", {});
  check("a master password is refused once the key is set up", (await vault("/unlock", "POST", { masterPassword: "anything-at-all" })).status === 400);
  check("a wrong unlock proof is refused", (await vault("/unlock", "POST", { auth: b64(32) })).status === 403);
  check("the right unlock proof opens the vault", (await vault("/unlock", "POST", { auth })).status === 200);
  check("a plain password can't be stored any more", (await vault("/accounts", "POST", { title: "Plain", password: "hunter2" })).status === 400);
  const sealed = { ciphertext: b64(80), iv: b64(12) };
  const made = await vault("/accounts", "POST", { title: "Sealed", username: "me", category: "Logins", sealed });
  check("a sealed entry is stored", made.status === 201, JSON.stringify(made.body));
  const listed = (await vault("/accounts")).body.items?.find((i) => i.id === made.body.id);
  check("it comes back sealed, as stored, with no server risk", listed?.format === 2 && listed.ciphertext === sealed.ciphertext && listed.risk === null && !listed.password);
  check("plain fields can't overwrite a sealed entry", (await vault(`/accounts/${made.body.id}`, "PUT", { password: "hunter2" })).status === 400);
  const resealed = { ciphertext: b64(96), iv: b64(12) };
  check("a new sealed value replaces it", (await vault(`/accounts/${made.body.id}`, "PUT", { title: "Sealed 2", sealed: resealed })).status === 200);
  check("and is what's stored", (await vault(`/accounts/${made.body.id}`)).body.item?.ciphertext === resealed.ciphertext);
  const newAuth = b64(32);
  const part = { salt: b64(16), iterations: 650000, wrappedKey: b64(48), wrappedKeyIv: b64(12), authSealed: b64(60), authIv: b64(12) };
  check("a new master password needs the current proof", (await vault("/key", "PUT", { auth: b64(32), newAuth, part })).status === 403);
  check("a new master password with the current proof", (await vault("/key", "PUT", { auth, newAuth, part })).status === 200);
  await vault("/lock", "POST", {});
  check("the old proof stops working", (await vault("/unlock", "POST", { auth })).status === 403);
  check("the new proof works, and the recovery seal is kept", (await vault("/unlock", "POST", { auth: newAuth })).status === 200 && (await vault("/key")).body.record.recoveryKey === record.recoveryKey);

  // Vault release 2a: the entry stage-web.yml left sealed on the server moves to the browser's key.
  check("a member can't use the move", (await call("/api/vault/move", { cookie: alice.cookie })).status === 401);
  const toMove = await vault("/move");
  check("the move counts the server-sealed entry", toMove.status === 200 && toMove.body.remaining === 1 && toMove.body.keyReady === true, JSON.stringify(toMove.body));
  check("the move needs the master password's proof", (await vault("/move", "POST", { auth: b64(32) })).status === 403);
  const batch = await vault("/move", "POST", { auth: newAuth });
  const entry = batch.body?.items?.[0];
  check("the proof opens it for the browser", batch.status === 200 && entry?.id === "ci-format1-entry" && entry.payload?.password === "ci-move-secret" && batch.body.done === true, JSON.stringify(batch.body));
  const moveTo = { ciphertext: b64(80), iv: b64(12) };
  check("a plain password can't be sent back", (await vault("/move", "PUT", { auth: newAuth, items: [{ id: entry?.id, updatedAt: entry?.updatedAt, password: "hunter2" }] })).status === 400);
  check("sending it back needs the proof too", (await vault("/move", "PUT", { auth: b64(32), items: [{ id: entry?.id, updatedAt: entry?.updatedAt, sealed: moveTo }] })).status === 403);
  check("a stale copy isn't stored", (await vault("/move", "PUT", { auth: newAuth, items: [{ id: entry?.id, updatedAt: new Date(0).toISOString(), sealed: moveTo }] })).body?.skipped?.[0] === entry?.id);
  const sealedRow = (await vault("/accounts")).body.items?.find((i) => i.id === made.body.id);
  check("an entry already on the browser's key isn't touched", (await vault("/move", "PUT", { auth: newAuth, items: [{ id: made.body.id, updatedAt: sealedRow?.updatedAt, sealed: moveTo }] })).body?.skipped?.[0] === made.body.id);
  const moved = await vault("/move", "PUT", { auth: newAuth, items: [{ id: entry?.id, updatedAt: entry?.updatedAt, sealed: moveTo }] });
  check("the sealed value replaces it", moved.status === 200 && moved.body.moved?.[0] === entry?.id, JSON.stringify(moved.body));
  check("sending it again changes nothing", (await vault("/move", "PUT", { auth: newAuth, items: [{ id: entry?.id, updatedAt: entry?.updatedAt, sealed: { ciphertext: b64(80), iv: b64(12) } }] })).body?.skipped?.[0] === entry?.id);
  const movedRow = (await vault("/accounts")).body.items?.find((i) => i.id === entry?.id);
  check("it's stored sealed, as sent", movedRow?.format === 2 && movedRow.ciphertext === moveTo.ciphertext && !movedRow.password);
  check("nothing is left to move", (await vault("/move")).body?.remaining === 0);
  await vault(`/accounts/${entry?.id}`, "DELETE");
  await vault(`/accounts/${made.body.id}`, "DELETE");
  await vault("/lock", "POST", {});
}


// My Journey: every member's own, and nobody else's.
const made = await call("/api/profile/journey", { json: { title: "Gold treasury", category: "ASSET_GOAL", subCategory: "GOLD", year: "2024-2030", status: "IN_PROGRESS", metrics: { currentGrams: 140, targetGrams: 250 }, skillsOrTags: "24K" }, cookie: alice.cookie });
check("a member adds a milestone", made.status === 201 && made.body?.metrics?.currentGrams === 140, `${made.status} ${JSON.stringify(made.body)}`);
check("a milestone needs a valid year", (await call("/api/profile/journey", { json: { title: "x", category: "CAREER", year: "soon" }, cookie: alice.cookie })).status === 400);
check("a member lists only their own milestones", (await call("/api/profile/journey", { cookie: alice.cookie })).body?.milestones?.length === 1);
check("another member sees none of them", (await call("/api/profile/journey", { cookie: bob.cookie })).body?.milestones?.length === 0);
check("another member can't change it", (await call(`/api/profile/journey/${made.body?.id}`, { method: "PATCH", json: { title: "mine now" }, cookie: bob.cookie })).status === 404);
check("another member can't delete it", (await call(`/api/profile/journey/${made.body?.id}`, { method: "DELETE", cookie: bob.cookie })).status === 404);
const logged = await call(`/api/profile/journey/${made.body?.id}`, { method: "PATCH", json: { metrics: { currentGrams: 150, targetGrams: 250 } }, cookie: alice.cookie });
check("the owner logs progress", logged.status === 200 && logged.body?.metrics?.currentGrams === 150, JSON.stringify(logged.body));
check("the owner deletes it", (await call(`/api/profile/journey/${made.body?.id}`, { method: "DELETE", cookie: alice.cookie })).status === 204);
check("My Journey needs a sign-in", (await call("/api/profile/journey")).status === 401);

// Opening a ticket.
check("subject is required", (await call("/api/support", { json: { subject: " ", content: "hi" }, cookie: alice.cookie })).status === 400);
const opened = await call("/api/support", { json: { subject: "More transactions please", content: "I hit my limit", priority: "HIGH" }, cookie: alice.cookie });
const ticketId = opened.body?.id;
check("member opens a ticket", opened.status === 201 && !!ticketId, JSON.stringify(opened.body));

// Search everything (GET /api/search): a member finds their own ticket, only in the groups a member can open; another
// member and the admin don't see it.
const searchFor = async (cookie, q) => (await call(`/api/search?q=${encodeURIComponent(q)}`, { cookie })).body?.groups ?? [];
const aliceGroups = await searchFor(alice.cookie, "More transactions");
check("a member's search finds their own ticket", aliceGroups.some((g) => g.items.some((i) => i.id === ticketId)), JSON.stringify(aliceGroups));
check("a member's search stays in a member's modules", aliceGroups.every((g) => ["transactions", "accounts", "notes"].includes(g.module)), aliceGroups.map((g) => g.module).join(","));
check("another member's search doesn't find it", !(await searchFor(bob.cookie, "More transactions")).some((g) => g.items.some((i) => i.id === ticketId)));
check("the admin's search doesn't find a member's ticket", !(await searchFor(admin, "More transactions")).some((g) => g.items.some((i) => i.id === ticketId)));
check("search needs a sign-in", (await call("/api/search?q=rent")).status === 401);

// Home's layout and the sidebar's width (ADR 0018): Home is the admin's; every account keeps its own sidebar width.
const adminBefore = JSON.stringify((await call("/api/preferences/home", { cookie: admin })).body);
const aliceHome = await call("/api/preferences/home", { cookie: alice.cookie });
check("a member reads their own Home layout, member widgets only", aliceHome.status === 200 && aliceHome.body?.widgets?.length > 0 && !aliceHome.body.widgets.some((w) => w.id === "networth" || w.id === "notes"), JSON.stringify(aliceHome.body?.widgets?.map((w) => w.id)));
const aliceSaved = await call("/api/preferences/home", { method: "PUT", json: { userId: "someone-else", widgets: [{ id: "recent", w: 3, h: 1, visible: true }, { id: "networth", w: 1, h: 2, visible: true }] }, cookie: alice.cookie });
check("a member saves their own layout, admin widgets dropped", aliceSaved.status === 200 && aliceSaved.body?.widgets?.[0]?.id === "recent" && !aliceSaved.body.widgets.some((w) => w.id === "networth"), JSON.stringify(aliceSaved.body?.widgets?.slice(0, 2)));
check("a member's layout is theirs alone", (await call("/api/preferences/home", { cookie: bob.cookie })).body?.custom === false);
check("the admin's layout is untouched by a member's save", JSON.stringify((await call("/api/preferences/home", { cookie: admin })).body) === adminBefore);
check("Home's layout needs a sign-in", (await call("/api/preferences/home")).status === 401);
check("Home's layout refuses nonsense", (await call("/api/preferences/home", { method: "PUT", json: { widgets: "all" }, cookie: admin })).status === 400);

// Favorites and recent pages (ADR 0029, T07, T08, T33): each account's own, pages only, filtered by role.
check("shortcuts need a sign-in", (await call("/api/preferences/shortcuts")).status === 401);
const aliceFav = await call("/api/preferences/shortcuts", { method: "PUT", json: { userId: "someone-else", favorites: [{ route: "/fitness", label: "Fitness" }, { route: "/vault", label: "Vault" }, { route: "/notes?open=abc", label: "A note" }] }, cookie: alice.cookie });
check("a member's favorites keep only their pages, never records", aliceFav.status === 200 && JSON.stringify(aliceFav.body?.favorites?.map((f) => f.route)) === '["/fitness"]', JSON.stringify(aliceFav.body));
check("a member's favorites are theirs alone", (await call("/api/preferences/shortcuts", { cookie: bob.cookie })).body?.favorites?.length === 0);
const aliceRecent = await call("/api/preferences/shortcuts", { method: "POST", json: { recent: { route: "/budget?tab=goals", label: "Goals" } }, cookie: alice.cookie });
check("a recent page goes first", aliceRecent.status === 200 && aliceRecent.body?.recents?.[0]?.route === "/budget?tab=goals", JSON.stringify(aliceRecent.body));
check("a Vault item is never a recent", (await call("/api/preferences/shortcuts", { method: "POST", json: { recent: { route: "/vault?item=x", label: "Item" } }, cookie: admin })).status === 400);
check("a member can't record an admin page", (await call("/api/preferences/shortcuts", { method: "POST", json: { recent: { route: "/vault", label: "Vault" } }, cookie: alice.cookie })).body?.recents?.some((r) => r.route === "/vault") === false);
check("shortcuts refuse nonsense", (await call("/api/preferences/shortcuts", { method: "PUT", json: { favorites: "all" }, cookie: admin })).status === 400);
check("clearing Recent keeps favorites", (await call("/api/preferences/shortcuts", { method: "DELETE", cookie: alice.cookie })).body?.favorites?.length === 1);
const starOn = await call("/api/preferences/shortcuts", { method: "POST", json: { favorite: { route: "/budget?tab=goals", label: "Goals" }, on: true }, cookie: alice.cookie });
check("one star tap adds a page on the server, keeping the rest", starOn.status === 200 && starOn.body?.favorites?.[0]?.route === "/budget?tab=goals" && starOn.body.favorites.length === 2, JSON.stringify(starOn.body));
check("one star tap takes it out", (await call("/api/preferences/shortcuts", { method: "POST", json: { favorite: { route: "/budget?tab=goals", label: "Goals" }, on: false }, cookie: alice.cookie })).body?.favorites?.length === 1);
check("a sub-path that could carry a record is refused", (await call("/api/preferences/shortcuts", { method: "POST", json: { favorite: { route: "/notes/abc", label: "Note" }, on: true }, cookie: admin })).status === 400);
const pages = ["/dashboard", "/notes", "/budget", "/vault", "/tasks", "/calendar", "/fitness", "/profile/journey", "/banking", "/trips", "/files", "/identity"].map((route) => ({ route, label: route }));
await call("/api/preferences/shortcuts", { method: "PUT", json: { favorites: pages }, cookie: admin });
check("a thirteenth favorite is refused, never dropping the oldest", (await call("/api/preferences/shortcuts", { method: "POST", json: { favorite: { route: "/settings", label: "Settings" }, on: true }, cookie: admin })).status === 409);
await call("/api/preferences/shortcuts", { method: "PUT", json: { favorites: [] }, cookie: admin });
// Reordering sends only the order and is merged on the server (O27): nothing added or dropped, nothing of another's.
await call("/api/preferences/shortcuts", { method: "PUT", json: { favorites: [{ route: "/notes", label: "Notes" }, { route: "/tasks", label: "To-Do" }] }, cookie: admin });
await call("/api/preferences/shortcuts", { method: "POST", json: { favorite: { route: "/calendar", label: "Calendar" }, on: true }, cookie: admin }); // starred "elsewhere"
const reordered = await call("/api/preferences/shortcuts", { method: "POST", json: { order: ["/tasks", "/notes", "/fitness"] }, cookie: admin });
check("a reorder keeps a favorite it didn't name and adds none", reordered.status === 200 && reordered.body?.favorites?.map((f) => f.route).join() === "/calendar,/tasks,/notes");
check("a reorder refuses nonsense", (await call("/api/preferences/shortcuts", { method: "POST", json: { order: "all" }, cookie: admin })).status === 400);
await call("/api/preferences/shortcuts", { method: "PUT", json: { favorites: [] }, cookie: admin });
const laid = await call("/api/preferences/home", { method: "PUT", json: { widgets: [{ id: "recent", w: 3, h: 1, visible: true }, { id: "bogus", w: 1, h: 1 }] }, cookie: admin });
check("Home's layout saves, cleaned", laid.status === 200 && laid.body?.widgets?.[0]?.id === "recent" && !laid.body.widgets.some((w) => w.id === "bogus"), JSON.stringify(laid.body?.widgets?.slice(0, 2)));
check("Home's layout resets", (await call("/api/preferences/home", { method: "DELETE", cookie: admin })).body?.custom === false);
// To-Do's lists are saved even while empty, can be renamed (tasks follow) and deleted (tasks move to Tasks).
const listName = `Smoke list ${stamp}`;
check("a member can't touch To-Do's lists", (await call("/api/tasks/lists", { cookie: alice.cookie })).status === 401);
check("an empty list is saved", (await call("/api/tasks/lists", { json: { name: listName }, cookie: admin })).status === 201 && (await call("/api/tasks/lists", { cookie: admin })).body?.lists?.includes(listName));
const listTask = await call("/api/tasks", { json: { title: "In the smoke list", list: listName }, cookie: admin });
const renamed = await call("/api/tasks/lists", { method: "PATCH", json: { name: listName, newName: `${listName} 2` }, cookie: admin });
check("a list renames with its tasks", renamed.status === 200 && (await call("/api/tasks?view=all", { cookie: admin })).body?.some?.((t) => t.id === listTask.body?.id && t.list === `${listName} 2`), JSON.stringify(renamed.body));
check("a list that isn't there can't be renamed", (await call("/api/tasks/lists", { method: "PATCH", json: { name: `${listName} gone`, newName: `${listName} 3` }, cookie: admin })).status === 404);
await call("/api/tasks/lists", { json: { name: `${listName} other` }, cookie: admin });
check("a rename onto a taken name is refused", (await call("/api/tasks/lists", { method: "PATCH", json: { name: `${listName} 2`, newName: `${listName} other` }, cookie: admin })).status === 409);
await call(`/api/tasks/lists?name=${encodeURIComponent(`${listName} other`)}`, { method: "DELETE", cookie: admin });
check("Tasks can't be renamed",(await call("/api/tasks/lists", { method: "PATCH", json: { name: "Tasks", newName: "Mine" }, cookie: admin })).status === 400);
const dropped = await call(`/api/tasks/lists?name=${encodeURIComponent(`${listName} 2`)}`, { method: "DELETE", cookie: admin });
check("a deleted list's tasks move to Tasks", dropped.status === 200 && dropped.body?.moved === 1 && (await call("/api/tasks?view=all", { cookie: admin })).body?.some?.((t) => t.id === listTask.body?.id && t.list === "Tasks"));
await call(`/api/tasks?id=${encodeURIComponent(listTask.body?.id ?? "")}`, { method: "DELETE", cookie: admin });
// A task's time of day (reminderAt): saved with its day, refused when it isn't a time, and dropped with the day.
const timed = await call("/api/tasks", { json: { title: "Smoke timed task", dueDate: "2030-01-02", reminderAt: "2030-01-02T13:30:00.000Z" }, cookie: admin });
check("a task keeps its time", timed.status === 201 && timed.body?.reminderAt === "2030-01-02T13:30:00.000Z", JSON.stringify(timed.body));
// Calendar's To-Do layer reads a range of days (to not included, at most 62 days).
const inRange = await call("/api/tasks?from=2030-01-01&to=2030-01-03", { cookie: admin });
check("Calendar finds a task in its range", inRange.status === 200 && inRange.body?.some?.((t) => t.id === timed.body?.id), JSON.stringify(inRange.body));
const outRange = await call("/api/tasks?from=2030-01-03&to=2030-01-05", { cookie: admin });
check("and not outside it", outRange.status === 200 && !outRange.body?.some?.((t) => t.id === timed.body?.id));
check("a bad range is refused", (await call("/api/tasks?from=2030-01-01&to=2030-06-01", { cookie: admin })).status === 400);
check("a member can't read the range", (await call("/api/tasks?from=2030-01-01&to=2030-01-03", { cookie: alice.cookie })).status === 401);
// Calendar's layers from other modules: a recurring bill shows each month (the owner's choice: monthly), the range is
// checked, and members are refused.
const smokeBill = await call("/api/budget/scheduled", { json: { name: "Smoke layer bill", amount: 12, currency: "USD", dueDate: "2030-01-15", recurring: true }, cookie: admin });
const febLayers = await call("/api/calendar/layers?from=2030-02-01&to=2030-03-01", { cookie: admin });
check("a recurring bill shows the next month in Calendar", febLayers.status === 200 && febLayers.body?.items?.some?.((i) => i.source === "bills" && i.title === "Smoke layer bill" && i.day === "2030-02-15"), JSON.stringify(febLayers.body).slice(0, 300));
check("and never before its due date", !(await call("/api/calendar/layers?from=2029-12-01&to=2030-01-01", { cookie: admin })).body?.items?.some?.((i) => i.title === "Smoke layer bill"));
check("Calendar layers refuse a bad range", (await call("/api/calendar/layers?from=2030-01-01&to=2030-06-01", { cookie: admin })).status === 400);
check("a member can't read Calendar layers", (await call("/api/calendar/layers?from=2030-02-01&to=2030-03-01", { cookie: alice.cookie })).status === 401);
await call(`/api/budget/scheduled?id=${encodeURIComponent(smokeBill.body?.id ?? "")}`, { method: "DELETE", cookie: admin });
check("a bad time is refused", (await call("/api/tasks", { method: "PATCH", json: { id: timed.body?.id, reminderAt: "half past" }, cookie: admin })).status === 400);
const undated = await call("/api/tasks", { method: "PATCH", json: { id: timed.body?.id, dueDate: null }, cookie: admin });
check("taking the date away takes the time", undated.status === 200 && undated.body?.dueDate === null && undated.body?.reminderAt === null, JSON.stringify(undated.body));
const noDay = await call("/api/tasks", { method: "PATCH", json: { id: timed.body?.id, reminderAt: "2030-01-03T08:00:00.000Z" }, cookie: admin });
check("a task without a day takes no time", noDay.status === 200 && noDay.body?.reminderAt === null, JSON.stringify(noDay.body));
await call(`/api/tasks?id=${encodeURIComponent(timed.body?.id ?? "")}`, { method: "DELETE", cookie: admin });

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

// The built-in error log (lib/errorLog.ts): any page may report, only the admin reads it, and nothing private is kept.
{
  const report = (json, cookie) => fetch(BASE + "/api/errors", { method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(json) });
  check("a signed-out page can report an error", (await report({ kind: "window", name: "TypeError", message: `Smoke ${stamp} amount 1234.56 for someone@example.com`, route: "/login?next=1", stack: "at f (/x.js:1:2)" })).status === 204);
  check("a report must be JSON", (await fetch(BASE + "/api/errors", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "x" })).status === 415);
  check("a report that isn't one is refused", (await report({ kind: "route" })).status === 400);
  check("an oversized report is refused", (await report({ kind: "window", message: "x".repeat(9000) })).status === 413);
  check("a member's report is taken", (await report({ kind: "window", name: "RangeError", message: `Smoke ${stamp} the member's words`, route: "/budget" }, alice.cookie)).status === 204);
  check("a member can't read the error log", (await call("/api/settings/errors", { cookie: alice.cookie })).status === 403);
  const log = (await call("/api/settings/errors", { cookie: admin })).body?.errors ?? [];
  const signedOut = log.find((e) => e.name === "TypeError" && e.message.startsWith("Smoke # amount"));
  check("the admin reads it, with the amount, the email and the query gone", signedOut?.message === "Smoke # amount #.# for [email]" && signedOut?.route === "/login", JSON.stringify(signedOut));
  check("no hashed address leaves the server", !!signedOut && !("ipHash" in signedOut));
  check("a member's error keeps no message", log.some((e) => e.name === "RangeError" && e.message === "" && e.role === "MEMBER"));
}

// One admin.
const accounts = async () => (await call("/api/settings/users", { cookie: admin })).body.users;
const adminId = (await accounts()).find((u) => u.role === "ADMIN").id;
const update = (json) => call("/api/settings/users", { method: "PATCH", json, cookie: admin });
check("there is one admin", (await accounts()).filter((u) => u.role === "ADMIN").length === 1);
check("an admin invite is refused", (await call("/api/settings/users/invites", { json: { role: "ADMIN" }, cookie: admin })).status === 403);
check("a member can't be made an admin", (await update({ userId: alice.id, role: "ADMIN" })).status === 403);
check("the admin can't be deactivated", (await update({ userId: adminId, isActive: false })).status === 400);
check("invited accounts are members", (await accounts()).find((u) => u.id === alice.id).role === "MEMBER");

// One account on several devices, each with its own cookie.
const opens = async (cookie) => (await call("/api/support", { cookie })).status;
const phone = await signIn(alice.email, alice.password);
check("a second device signs in without ending the first", (await opens(alice.cookie)) === 200 && (await opens(phone)) === 200);
const renewal = await fetch(`${BASE}/api/auth/session`, { headers: { Cookie: phone } });
const renewed = renewal.headers.getSetCookie().find((c) => c.includes("session-token"));
check("a visit renews the sign-in for 30 days", /Max-Age=259\d{4}|Expires=/i.test(renewed ?? "") && (await renewal.json()).user?.email === alice.email, renewed?.split(";").slice(1).join(";"));

// Ending sessions: a cookie has to stop working straight away, on every device.
check("revoke answers", (await update({ userId: alice.id, revokeSessions: true })).status === 200);
check("revoked: every device is signed out", (await opens(alice.cookie)) === 401 && (await opens(phone)) === 401);
const redirected = await fetch(`${BASE}/budget`, { redirect: "manual", headers: { Cookie: phone } });
check("revoked: pages go to sign-in", redirected.status === 307 && redirected.headers.get("location")?.includes("/login"));
const carol = await member("carol");
check("deactivate answers", (await update({ userId: carol.id, isActive: false })).status === 200);
check("deactivated: the open session ends", (await opens(carol.cookie)) === 401);
check("deactivated: can't sign in", await signIn(carol.email, carol.password).then(() => false, () => true));

// A member's own account, and the admin's Settings closed to them.
const headers = (await fetch(BASE + "/login")).headers;
check("other sites can't frame the app", headers.get("x-frame-options") === "SAMEORIGIN");
check("browsers don't guess file types", headers.get("x-content-type-options") === "nosniff");
const pageFor = (cookie, path) => fetch(BASE + path, { redirect: "manual", headers: { Cookie: cookie } });
// The public landing page (ADR 0029, P05): signed out it shows, with sign-in and a disabled invite placeholder and no
// sign-up form; signed in it goes to the account's home.
const landing = await fetch(BASE + "/", { redirect: "manual" });
const landingHtml = await landing.text();
check("signed out, / is the landing page", landing.status === 200 && landingHtml.includes("Request an invite") && landingHtml.includes("/login") && !/<form/i.test(landingHtml), String(landing.status));
check("signed in, / goes to the admin's home", (await pageFor(admin, "/")).headers.get("location")?.endsWith("/dashboard") === true);
check("signed in, / goes to a member's home", (await pageFor(bob.cookie, "/")).headers.get("location")?.endsWith("/budget") === true);
const memberAccount = await pageFor(bob.cookie, "/account");
check("a member opens their account page", memberAccount.status === 200);
check("a member's account page has no Vault notice", !(await memberAccount.text()).includes("Vault master password"));
const memberHome = await (await pageFor(bob.cookie, "/budget")).text();
for (const link of ["/vault", "/settings", "/banking"]) check(`a member's page has no link to ${link}`, !memberHome.includes(`href="${link}"`));
check("a member's page links to Budget", memberHome.includes('href="/budget"'));
check("the admin's page does link to the Vault", (await (await pageFor(admin, "/budget")).text()).includes('href="/vault"'));
check("a member can't read system health", (await pageFor(bob.cookie, "/api/settings/telemetry")).status === 403);

// Each account's own Google Drive (ADR 0011): a member sees only their own storage and may upload to it.
const storage = await call("/api/storage/status", { cookie: bob.cookie });
check("a member reads their own storage status", storage.status === 200 && storage.body.connected === false && storage.body.provider === null, JSON.stringify(storage.body));
check("a member can't read the admin's Drive details", (await call("/api/storage/drive", { cookie: bob.cookie })).status === 401);
// Alice's session was revoked above: she signs in again for these.
const aliceNow = await signIn(alice.email, alice.password);
// ADR 0028: a member changes their own profile and preferences, and nothing about anyone's access.
const accountOf = async (cookie) => (await call("/api/account", { cookie })).body;
const patchAccount = (json, cookie = bob.cookie) => call("/api/account", { method: "PATCH", json, cookie });
check("the account needs a sign-in", (await call("/api/account")).status === 401 && (await call("/api/account", { method: "PATCH", json: { name: "Nobody" } })).status === 401);
const bobBefore = await accountOf(bob.cookie), adminProfileBefore = JSON.stringify(await accountOf(admin));
check("a member reads their own account", bobBefore?.profile?.email === bob.email && bobBefore.profile.role === "MEMBER" && !("passwordHash" in bobBefore.profile), JSON.stringify(bobBefore));
const edited = await patchAccount({ name: "Bob Renamed", nickname: "Bobby", country: "Canada", timezone: "America/Toronto", currency: "USD", dateFormat: "YYYY-MM-DD", timeFormat: "12h", theme: "dark", accentColor: "#3566e8", display: { contrast: true } });
check("a member changes their own profile and preferences", edited.status === 200 && edited.body?.profile?.name === "Bob Renamed" && edited.body.profile.accentColor === "#3566E8" && edited.body.display?.contrast === true, JSON.stringify(edited.body));
for (const [name, body] of [["role", { role: "ADMIN" }], ["email", { email: adminEmail }], ["status", { isActive: true }], ["sessions", { sessionVersion: 0 }], ["password", { passwordHash: "x" }], ["id", { id: adminId }], ["userId", { userId: adminId }], ["preferences", { preferences: {} }], ["an operation", { name: { set: "x" } }], ["currency", { currency: "XXX" }], ["time zone", { timezone: "../x" }], ["display", { display: { evil: 1 } }]]) {
  const refused = await patchAccount({ nickname: "Sneaked", ...body });
  check(`a member's ${name} can't be changed, nor anything beside it`, refused.status === 400 && (await accountOf(bob.cookie)).profile.nickname === "Bobby", `${refused.status}`);
}
check("the member is still a member", (await accountOf(bob.cookie)).profile.role === "MEMBER");
check("nobody else's account changed", JSON.stringify(await accountOf(admin)) === adminProfileBefore);
for (const [path, method] of [["/api/settings", "GET"], ["/api/settings", "PATCH"], ["/api/settings/users", "GET"], ["/api/settings/telemetry", "GET"], ["/api/settings/errors", "GET"], ["/api/preferences/display", "PATCH"], ["/api/preferences/sidebar", "PUT"], ["/api/preferences/category-icons", "PATCH"]]) {
  check(`${method} ${path} still refuses a member`, [401, 403].includes((await call(path, { method, json: method === "GET" ? undefined : { name: "x" }, cookie: bob.cookie })).status));
}
check("the settings page still refuses a member", (await fetch(`${BASE}/settings`, { redirect: "manual", headers: { Cookie: bob.cookie } })).status === 307);
await patchAccount({ name: bobBefore.profile.name, nickname: bobBefore.profile.nickname ?? "", country: bobBefore.profile.country ?? "", timezone: bobBefore.profile.timezone, currency: bobBefore.profile.currency, dateFormat: bobBefore.profile.dateFormat, timeFormat: bobBefore.profile.timeFormat, theme: bobBefore.profile.theme, accentColor: bobBefore.profile.accentColor, display: bobBefore.display });
// What statement imports remember, and Safe until payday: each account's own (batch 4).
check("import settings need a sign-in", (await call("/api/finance/import-settings")).status === 401);
const aliceFood = await call("/api/expenses/categories", { json: { name: `Smoke batch 4 ${stamp}`, group: "Other" }, cookie: aliceNow });
const aliceRule = { merchant: "smoke shop", categoryId: aliceFood.body?.id };
check("a member saves a merchant rule", (await call("/api/finance/import-settings", { method: "PUT", json: { rules: [aliceRule] }, cookie: aliceNow })).status === 200);
// Saves to different parts of the same account's preferences, at the same moment: none undoes another. The admin's, since
// display settings are the admin's to save; put back afterwards.
const adminRuleCategory = (await call("/api/expenses/categories", { json: { name: `P4 rules ${stamp}`, group: "Other" }, cookie: admin })).body?.id;
const manyRules = Array.from({ length: 6 }, (_, i) => ({ merchant: `smoke ${"abcdef"[i].repeat(4)}`, categoryId: adminRuleCategory }));
const displayBefore = (await call("/api/preferences/display", { cookie: admin })).body;
await Promise.all([
  ...manyRules.map((rule) => call("/api/finance/import-settings", { method: "PUT", json: { rules: [rule] }, cookie: admin })),
  call("/api/preferences/display", { method: "PATCH", json: { compactHeader: !displayBefore.compactHeader }, cookie: admin }),
  call("/api/preferences/display", { method: "PATCH", json: { contrast: !displayBefore.contrast }, cookie: admin }),
]);
const keptRules = (await call("/api/finance/import-settings", { cookie: admin })).body?.rules ?? [];
const displayAfter = (await call("/api/preferences/display", { cookie: admin })).body;
check("preference saves made at once all stay", manyRules.every((rule) => keptRules.some((kept) => kept.merchant === rule.merchant)), `${keptRules.length} rules`);
check("and two changes to the same part both stay", displayAfter.contrast === !displayBefore.contrast && displayAfter.compactHeader === !displayBefore.compactHeader, JSON.stringify(displayAfter));
await call("/api/preferences/display", { method: "PATCH", json: { contrast: displayBefore.contrast, compactHeader: displayBefore.compactHeader }, cookie: admin });
await call(`/api/expenses/categories/${adminRuleCategory}`, { method: "DELETE", cookie: admin });
for (const rule of manyRules) await call(`/api/finance/import-settings?merchant=${encodeURIComponent(rule.merchant)}`, { method: "DELETE", cookie: admin });
check("another member doesn't see it", !JSON.stringify((await call("/api/finance/import-settings", { cookie: bob.cookie })).body).includes("smoke shop"));
check("a rule can't file under another member's category", (await call("/api/finance/import-settings", { method: "PUT", json: { rules: [aliceRule] }, cookie: bob.cookie })).status === 400);
for (const today of ["0001-01-01", "2100-01-01"]) check(`Safe until payday refuses ${today}`, (await call(`/api/finance/planning?currency=USD&today=${today}`, { cookie: bob.cookie })).status === 400);
check("a month that does not exist reads as this month", (await call("/api/expenses/summary?month=2026-13", { cookie: bob.cookie })).status === 200);
const bobSafe = await call("/api/finance/planning?currency=USD&today=2026-12-01", { cookie: bob.cookie });
check("Safe until payday reads only the caller's own records", bobSafe.status === 200 && !JSON.stringify(bobSafe.body).includes("Smoke wallet"), JSON.stringify(bobSafe.body));
// A statement import sent twice (a lost answer, a second press) adds its rows once.
const aliceWallet = await call("/api/expenses/accounts", { json: { name: `Smoke import ${stamp}`, currency: "USD" }, cookie: aliceNow });
const importBody = { accountId: aliceWallet.body?.id, importKey: `smoke-${stamp}`, rows: [0, 1].map((line) => ({ line, type: "EXPENSE", description: `P4 row ${line}`, amount: 5 + line, date: "2026-11-01", categoryId: aliceFood.body?.id })) };
const importOnce = () => call("/api/expenses/batch", { json: importBody, cookie: aliceNow });
const [firstImport, secondImport] = await Promise.all([importOnce(), importOnce()]);
check("an import sent twice at once adds its rows once", firstImport.body?.inserted + secondImport.body?.inserted === 2, JSON.stringify([firstImport.body, secondImport.body]));
check("and again later adds none", (await importOnce()).body?.inserted === 0);
const otherWallet = await call("/api/expenses/accounts", { json: { name: `Smoke other ${stamp}`, currency: "USD" }, cookie: aliceNow });
check("nor be sent to another account", (await call("/api/expenses/batch", { json: { ...importBody, accountId: otherWallet.body?.id }, cookie: aliceNow })).status === 409);
check("two rows can't share a line", (await call("/api/expenses/batch", { json: { ...importBody, rows: [importBody.rows[0], importBody.rows[0]] }, cookie: aliceNow })).status === 400);
// P1-4: a file that isn't what its name says is refused before anything is kept (lib/fileContent.ts).
for (const [name, type] of [["invoice.pdf", "application/pdf"], ["photo.jpg", "image/jpeg"], ["blob", "image/png"]]) {
  const form = new FormData();
  form.append("files", new Blob(["<!doctype html><script>alert(1)</script>"], { type }), name);
  const res = await fetch(`${BASE}/api/files`, { method: "POST", headers: { Cookie: admin }, body: form });
  check(`a web page named ${name} (${type}) is refused`, res.status === 415, `status ${res.status}`);
}
// P0-5: the admin's zip export holds the admin's own records only, and Import takes back nothing else. Alice and Bob
// have Cashflow, Fitness and support records by now.
const zipBytes = async () => new Uint8Array(await (await fetch(`${BASE}/api/storage/export`, { headers: { Cookie: admin } })).arrayBuffer());
const adminFood = await call("/api/expenses/categories", { json: { name: `P05 food ${stamp}`, group: "Food & dining" }, cookie: admin });
const adminBudget = await call("/api/expenses/budgets", { json: { name: "P05 week", categoryIds: [adminFood.body?.id], currency: "USD", amount: 100, period: "WEEKLY" }, cookie: admin });
const exportedZip = unzipSync(await zipBytes());
const zipText = Object.entries(exportedZip).map(([name, bytes]) => `${name}\n${strFromU8(bytes)}`).join("\n");
for (const who of [alice, bob]) check(`the admin's export holds nothing of ${who.name}'s`, !zipText.includes(who.id) && !zipText.includes(who.email) && !zipText.includes("Smoke wallet"));
for (const model of ["InviteToken", "PushSubscription", "VaultViewSecret", "VaultItem", "VaultKey", "VaultPinDevice", "StorageConnection", "CalendarFeed", "ErrorLog", "ActivityLog", "SupportTicket", "SupportMessage", "User"]) {
  check(`no ${model} in the export`, !exportedZip[`json/${model}.json`]);
}
const exportedOf = (model) => JSON.parse(strFromU8(exportedZip[`json/${model}.json`] ?? strToU8("[]")));
check("it does hold the admin's own transactions", exportedOf("ExpenseTransaction").length > 0 && exportedOf("ExpenseTransaction").every((row) => row.userId === adminId && !("clientKey" in row)));
const importZip = async (files, cookie = admin) => {
  const form = new FormData();
  form.append("file", new Blob([zipSync(files)], { type: "application/zip" }), "test.zip");
  const res = await fetch(`${BASE}/api/storage/import?apply=1`, { method: "POST", headers: { Cookie: cookie }, body: form });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const noteRow = (id, userId) => ({ id, userId, title: `P05 ${id}`, content: "x", tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
const planted = (manifest) => ({
  "manifest.json": strToU8(JSON.stringify({ app: "sarvam-maya-core", ...manifest })),
  "json/Note.json": strToU8(JSON.stringify([noteRow(`mine-${stamp}-${manifest.version}`, adminId), noteRow(`alices-${stamp}-${manifest.version}`, alice.id)])),
  "json/InviteToken.json": strToU8(JSON.stringify([{ id: `inv-${stamp}`, token: `planted-${stamp}`, role: "MEMBER", createdById: adminId, expiresAt: new Date(Date.now() + 86_400_000).toISOString() }])),
  // Alice's own account as the parent of a row that says it's the admin's.
  "json/SavingsGoal.json": strToU8(JSON.stringify([{ id: `goal-${stamp}-${manifest.version}`, userId: adminId, name: "P05 goal", targetAmount: "10", startAmount: "0", currency: "USD", accountId: wallet.body?.id, icon: "x", color: "#000000", sortOrder: 0, isSample: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }])),
});
// A budget keeps its categories through a zip, and only the admin's own; one category of Alice's is planted beside it.
const budgetZip = (id) => ({
  "manifest.json": strToU8(JSON.stringify({ app: "sarvam-maya-core", version: 2, owner: adminId })),
  "json/ExpenseBudget.json": strToU8(JSON.stringify([{ ...exportedOf("ExpenseBudget").find((b) => b.id === adminBudget.body?.id), id, name: "P05 budget", categories: [{ id: adminFood.body?.id }, { id: aliceFood.body?.id }] }])),
});
check("the export names each budget's categories", exportedOf("ExpenseBudget").find((b) => b.id === adminBudget.body?.id)?.categories.map((c) => c.id).join() === adminFood.body?.id, JSON.stringify(adminBudget.body));
{
  const result = await importZip(budgetZip(`budget-${stamp}`));
  const restored = JSON.parse(strFromU8(unzipSync(await zipBytes())["json/ExpenseBudget.json"])).find((b) => b.id === `budget-${stamp}`);
  check("a restored budget has the admin's category and not Alice's", restored?.categories.length === 1 && restored.categories[0].id === adminFood.body?.id, JSON.stringify(result.body));
}
for (const manifest of [{ version: 1 }, { version: 2, owner: adminId }]) {
  const result = await importZip(planted(manifest));
  const titles = (await call("/api/notes", { cookie: admin })).body.map((n) => n.title);
  check(`a version ${manifest.version} zip: the admin's note comes back, a member's doesn't become the admin's`, result.status === 200 && titles.includes(`P05 mine-${stamp}-${manifest.version}`) && !titles.includes(`P05 alices-${stamp}-${manifest.version}`), JSON.stringify(result.body));
  check(`a version ${manifest.version} zip can't plant an invite`, !result.body?.result?.InviteToken && (await call("/api/auth/register", { json: { inviteToken: `planted-${stamp}`, name: "x", email: `planted${stamp}@test.local`, password: "member-pass-123456" } })).status >= 400);
  const goal = (await call("/api/expenses/goals", { cookie: admin })).body.find((g) => g.id === `goal-${stamp}-${manifest.version}`);
  check(`a version ${manifest.version} zip can't attach a record to a member's account`, goal && goal.accountId === null, JSON.stringify(goal));
}
check("a member can't export", (await call("/api/storage/export", { cookie: bob.cookie })).status === 401);
check("a member can't import", (await importZip(planted({ version: 2, owner: bob.id }), bob.cookie)).status === 401);

check("a member can't see the Drive backups", (await call("/api/storage/backup", { cookie: bob.cookie })).status === 401);
check("a member can't start a Drive backup", (await call("/api/storage/backup", { method: "POST", cookie: bob.cookie })).status === 401);
check("a backup without Drive asks to connect it", (await call("/api/storage/backup", { method: "POST", cookie: admin })).status === 409);
// Setting a member's password (Settings › Users & Access): the admin only, with their own password.
check("setting a member's password needs a sign-in", (await call("/api/settings/users/password", { json: { userId: "x", password: "x", newPassword: "longenough1" } })).status === 403);
check("a member can't set anyone's password", (await call("/api/settings/users/password", { json: { userId: "x", password: "x", newPassword: "longenough1" }, cookie: bob.cookie })).status === 403);
check("setting a member's password needs the admin's own password", (await call("/api/settings/users/password", { json: { userId: "x", password: "wrong-password", newPassword: "longenough1" }, cookie: admin })).status === 403);
// The vault PIN (ADR 0025): admins only; a device the server doesn't know is gone, with nothing released.
const pinProof = "A".repeat(43) + "=";
check("the vault PIN needs a sign-in", (await call("/api/vault/pin/unlock", { json: { deviceId: "x", proof: pinProof } })).status === 401);
check("a member has no vault PIN", (await call("/api/vault/pin/unlock", { json: { deviceId: "x", proof: pinProof }, cookie: bob.cookie })).status === 401);
const unknownPin = await call("/api/vault/pin/unlock", { json: { deviceId: "no-such-device", proof: pinProof }, cookie: admin });
check("an unknown device's PIN is gone and releases nothing", unknownPin.status === 410 && unknownPin.body?.gone === true && !unknownPin.body?.share, JSON.stringify(unknownPin.body));
check("a member without Drive has nothing to disconnect", (await call("/api/storage/drive", { method: "DELETE", cookie: bob.cookie })).status === 404);
const start = await call("/api/files/uploads", { json: { files: [{ name: "report.pdf", size: 10, type: "application/pdf" }], folder: "Fitness", shelf: "DOCUMENT" }, cookie: bob.cookie });
check("a member may start an upload (local storage here; on Vercel their own Drive)", start.status === 200 && start.body.mode === "local", `${start.status} ${JSON.stringify(start.body)}`);
check("storage status needs a sign-in", (await call("/api/storage/status")).status === 401);
check("a Drive ticket needs a sign-in", (await call("/api/storage/drive/ticket", { method: "POST" })).status === 401);
const lost = await call("/api/storage/drive/callback?code=x&state=y");
check("a Drive callback without its signed state is refused", lost.status === 303 && lost.location === "/account?reason=The+sign-in+expired.+Try+Connect+again.&drive=error", `${lost.status} ${lost.location}`);
const health = await (await pageFor(admin, "/api/settings/telemetry")).json();
check("the admin sees active users and database size", health.tables.activeUsers >= 1 && health.tables.activeUsers <= health.tables.users && health.dbSize.bytes > 0);
check("the admin's card has the Vault notice", (await (await pageFor(admin, "/account")).text()).includes("Vault master password"));
for (const path of ["/settings", "/settings/users"]) {
  const page = await pageFor(bob.cookie, path);
  check(`a member is turned away from ${path}`, page.status === 307 && page.headers.get("location") === "/budget", `${page.status} ${page.headers.get("location")}`);
}
check("the admin's Settings lists only admins and no sessions", await call("/api/settings", { cookie: admin }).then(({ body }) => body.users.every((u) => u.role === "ADMIN") && !("sessions" in body)));

// Target bands are a member's own, and a weigh-in carries a resting pulse.
const fitness = (path, cookie, json, method) => call(`/api/fitness/${path}`, { method, json, cookie });
const target = await fitness("goals", bob.cookie, { title: "Weight target", metric: "weight", status: "active", targetValue: 72, targetMax: 75 });
check("a member sets a target band", target.status === 201 && target.body.targetMax === 75, JSON.stringify(target.body));
const othersGoals = await fitness("goals", await signIn(alice.email, alice.password)); // her first cookie was revoked above
check("the band is theirs alone", othersGoals.status === 200 && othersGoals.body.length === 0, `${othersGoals.status} ${JSON.stringify(othersGoals.body)}`);
check("a band can be changed", (await fitness("goals", bob.cookie, { id: target.body.id, targetMax: 76 }, "PATCH")).body.targetMax === 76);
const reading = await fitness("body", bob.cookie, { date: "2026-10-01", weightKg: 80, restingHeartRate: 61 });
check("a weigh-in keeps a resting heart rate", reading.status === 201 && reading.body.restingHeartRate === 61, JSON.stringify(reading.body));

// Changing your own password.
const dave = await member("dave");
const davePhone = await signIn(dave.email, dave.password);
const changePassword = (json, cookie) => call("/api/user/password", { json, cookie });
const nextPassword = "a-new-password-456";
check("password change refuses without sign-in", (await changePassword({ currentPassword: "x", newPassword: nextPassword })).status === 401);
check("password change needs the current password", (await changePassword({ currentPassword: "wrong", newPassword: nextPassword }, dave.cookie)).status === 400);
check("a short password is refused", (await changePassword({ currentPassword: dave.password, newPassword: "short" }, dave.cookie)).status === 400);
check("the same password is refused", (await changePassword({ currentPassword: dave.password, newPassword: dave.password }, dave.cookie)).status === 400);
const changed = await changePassword({ currentPassword: dave.password, newPassword: nextPassword, userId: bob.id }, dave.cookie);
check("a member changes their password", changed.status === 200 && changed.body.email === dave.email, JSON.stringify(changed.body));
check("the old password stops working", await signIn(dave.email, dave.password).then(() => false, () => true));
check("the change signs out every device", (await opens(dave.cookie)) === 401 && (await opens(davePhone)) === 401);
const daveAgain = await signIn(dave.email, nextPassword);
check("the new password signs in", (await opens(daveAgain)) === 200);
check("only your own password changes, whatever the request says", await signIn(bob.email, bob.password).then(() => true, () => false));
for (let i = 0; i < 5; i++) await changePassword({ currentPassword: "wrong", newPassword: nextPassword }, daveAgain);
check("guessing the current password is limited", (await changePassword({ currentPassword: nextPassword, newPassword: "another-password-789" }, daveAgain)).status === 429);

// Deleting a member frees their place, and takes their data with it. The data check reads the database directly, so it
// runs on the pipeline's throwaway database only.
const ciDb = process.env.CI ? new (await import("@prisma/client")).PrismaClient() : null;
if (ciDb) await ciDb.note.create({ data: { userId: carol.id, title: "Carol's note", content: "deleted with her" } });
// P1-3: search and logo lookups past an account's limit answer 429 (lib/rateLimitCore.ts). The lookups up to the limit
// are written straight to the counter, so nothing outside is asked.
if (ciDb) {
  for (const [kind, burst, path] of [["search", 200, "/api/search?q=rent"], ["logo", 300, "/api/logos?domain=netflix.com"], ["logoSearch", 200, "/api/logos/search?q=ne"]]) {
    await ciDb.loginAttempt.deleteMany({ where: { email: `LIMIT:${kind}:${bob.id}` } });
    await ciDb.loginAttempt.createMany({ data: Array.from({ length: burst - 1 }, () => ({ email: `LIMIT:${kind}:${bob.id}` })) });
    if (kind !== "logo") check(`${path}: the last one inside the limit is answered`, (await call(path, { cookie: bob.cookie })).status === 200);
    else await ciDb.loginAttempt.create({ data: { email: `LIMIT:logo:${bob.id}` } });
    const refused = await fetch(BASE + path, { headers: { Cookie: bob.cookie } });
    check(`${path}: past the limit, 429`, refused.status === 429 && refused.headers.get("cache-control") === "no-store" && Number(refused.headers.get("retry-after")) > 0, `status ${refused.status}`);
  }
  check("another account's search isn't held by it", (await call("/api/search?q=rent", { cookie: admin })).status === 200);
  check("and it isn't held from signing in", await signIn(bob.email, bob.password).then(() => true, () => false));
}
// An invite that has had its tries is refused, and stays unused (MAX_INVITE_ATTEMPTS, lib/invitesCore.ts).
if (ciDb) {
  const { id, token } = (await call("/api/settings/users/invites", { json: { role: "MEMBER" }, cookie: admin })).body.invite;
  await ciDb.inviteToken.update({ where: { id }, data: { attempts: 5 } });
  const tried = await call("/api/auth/register", { json: { inviteToken: token, name: "tries", email: `tries${stamp}@test.local`, password: "member-pass-123456" } });
  check("an invite with no tries left is refused", tried.status === 429 && (await ciDb.inviteToken.findUnique({ where: { id } })).usedAt === null, `status ${tried.status}`);
  await ciDb.inviteToken.delete({ where: { id } });
}
const remove = (json) => call("/api/settings/users", { method: "DELETE", json, cookie: admin });
const removal = { userId: carol.id, password: adminPassword, confirm: carol.name };
check("delete refuses a member", (await call("/api/settings/users", { method: "DELETE", json: removal, cookie: bob.cookie })).status === 403);
check("delete needs the admin's password", (await remove({ ...removal, password: "wrong" })).status === 403);
check("delete needs the name typed", (await remove({ ...removal, confirm: "nope" })).status === 400);
check("delete refuses an active account", (await remove({ ...removal, userId: bob.id, confirm: bob.name })).status === 400);
check("delete refuses the admin", (await remove({ ...removal, userId: adminId, confirm: "x" })).status === 400);
check("a deactivated member is deleted", (await remove(removal)).status === 200 && !(await accounts()).some((u) => u.id === carol.id));
if (ciDb) {
  // Every table that points at a user, found from the schema, so a new one is covered without editing this.
  const { Prisma } = await import("@prisma/client");
  const left = [];
  for (const model of Prisma.dmmf.datamodel.models) {
    for (const field of model.fields) {
      if (field.type !== "User" || !field.relationFromFields?.length) continue;
      const key = field.relationFromFields[0];
      const count = await ciDb[model.name[0].toLowerCase() + model.name.slice(1)].count({ where: { [key]: carol.id } });
      if (count) left.push(`${model.name}.${key}: ${count}`);
    }
  }
  check("deleting a member leaves none of their rows", left.length === 0, left.join(", "));
  await ciDb.$disconnect();
}

// A shared link's preview points back at the site that served it, never another host (Brand Kit V3.2 icon, square).
{
  const landing = await fetch(`${BASE}/`).then((r) => r.text());
  const og = landing.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "";
  check("the Open Graph image is this site's own Brand Kit icon", og.startsWith(`${new URL(BASE).origin}/`) && og.endsWith("/icons/icon-512.png"), og || "no og:image");
}

// Sign-in lock: five wrong passwords lock an email for 15 minutes, except in a browser that signed in to it before
// (lib/trustedDevice.ts), so failing on purpose can't keep the owner out.
check("marking a trusted browser needs a sign-in", (await call("/api/user/device", { method: "POST" })).status === 401);
const dora = await member("dora");
const marked = await fetch(`${BASE}/api/user/device`, { method: "POST", headers: { Cookie: dora.cookie } });
const device = marked.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.startsWith("sarvix-device="));
check("a signed-in account can mark its browser as trusted", marked.status === 200 && !!device);
for (let i = 0; i < 5; i++) await signIn(dora.email, "wrong-password-123").catch(() => null);
check("five wrong passwords lock the email for an unknown browser", await signIn(dora.email, dora.password).then(() => false, () => true));
check("a browser that signed in before still gets in", await signIn(dora.email, dora.password, device).then(() => true, () => false));

// Sign out everywhere (Settings › Security): every session of that account ends, this one too, and nobody else's.
check("signing out everywhere needs a sign-in", (await call("/api/user/sign-out-everywhere", { method: "POST" })).status === 401);
const doraLaptop = await signIn(dora.email, dora.password, device);
check("sign out everywhere answers", (await call("/api/user/sign-out-everywhere", { method: "POST", cookie: doraLaptop })).status === 200);
check("it ends every session of that account", (await opens(dora.cookie)) === 401 && (await opens(doraLaptop)) === 401);
check("other accounts stay signed in", (await opens(admin)) === 200);

// The cap, on the pipeline's throwaway database only: this fills every place.
if (process.env.CI) {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  const register = (inviteToken, name) => call("/api/auth/register", { json: { inviteToken, name, email: `${name}${stamp}@test.local`, password: "member-pass-123456" } });
  const invite = () => call("/api/settings/users/invites", { json: {}, cookie: admin });
  // An invite the checks can't get from the app, because the app stops handing them out: the kind left over from before the cap.
  const extraInvite = async (token, role) => (await db.inviteToken.create({ data: { token: `${token}-${stamp}`, role, expiresAt: new Date(Date.now() + 3_600_000), createdById: adminId } })).token;

  const links = [];
  for (let taken = (await accounts()).length; taken + links.length < 14; ) links.push((await invite()).body.invite.token);
  for (const [i, token] of links.entries()) check(`place ${(await accounts()).length + 1} fills`, (await register(token, `fill${i}`)).status === 201);
  const held = (await invite()).body.invite;
  check("a pending invite holds the 15th place", (await invite()).status === 403);
  check("revoking it frees the place", (await call(`/api/settings/users/invites?id=${held.id}`, { method: "DELETE", cookie: admin })).status === 200);

  // Two sign-ups race for the last place, one of them on an old admin invite.
  const race = await Promise.all([register(await extraInvite("race-a", "ADMIN"), "racea"), register(await extraInvite("race-b", "MEMBER"), "raceb")]);
  check("two sign-ups can't share the last place", race.map((r) => r.status).sort().join() === "201,403", race.map((r) => r.status).join());
  check("the refusal says why", race.some((r) => r.body?.error === "Instance registration closed: Maximum capacity of 15 users reached."));
  const full = await accounts();
  check("15 accounts, one admin", full.length === 15 && full.filter((u) => u.role === "ADMIN").length === 1, `${full.length} accounts`);
  check("the 16th is refused and its invite isn't used", (await register(await extraInvite("late", "MEMBER"), "late")).status === 403 && (await db.inviteToken.findFirst({ where: { token: `late-${stamp}` } })).usedAt === null);
  await db.inviteToken.deleteMany({ where: { usedAt: null } });
  check("invites stop when full", (await invite()).status === 403);
  check("the sessions table is gone", (await db.$queryRaw`SELECT to_regclass('public.sessions')::text AS found`)[0].found === null);
  check("the database refuses a second admin", await db.user.update({ where: { id: alice.id }, data: { role: "ADMIN" } }).then(() => false, () => true));
  await db.$disconnect();
}

console.log(failed ? `\n${failed} check(s) failed` : "\nall support checks passed");
process.exit(failed ? 1 : 0);
