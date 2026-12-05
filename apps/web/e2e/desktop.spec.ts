import { ADMIN, centre, expect, signIn, test } from "./helpers";

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  // One wrong password only: five lock the email for 15 minutes (lib/admins.ts), and the access test runs after this.
  test("a wrong password is refused, the right one signs in", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email", { exact: true }).fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-admin-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible(); // Next's route announcer is an alert too
    await signIn(page, ADMIN.email, ADMIN.password);
  });
});

// Settings › Appearance › Category icons (lib/categoryLook.ts): a background shape shows at once on the page's tiles,
// survives a reload, and the interface icon style choice is gone (Two-colour only).
test("a category icon shape applies at once and stays after a reload", async ({ page }) => {
  await page.goto("/settings?section=appearance");
  await expect(page.getByRole("combobox", { name: "Icon pack" })).toHaveCount(0);
  try {
    const saved = page.waitForResponse((r) => r.url().includes("/api/preferences/category-icons") && r.request().method() === "PATCH" && r.ok());
    await page.getByRole("button", { name: "Hexagon" }).click();
    await saved;
    await expect(page.locator("[data-app-frame]")).toHaveAttribute("data-cat-shape", "hexagon");
    await expect(page.getByRole("button", { name: "Hexagon" })).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("[data-app-frame]")).toHaveAttribute("data-cat-shape", "hexagon");
    expect((await page.request.patch("/api/preferences/category-icons", { data: { shape: "star" } })).status()).toBe(400);
  } finally {
    // Back to "not chosen" so later tests and screenshots keep the default tiles.
    await page.request.patch("/api/preferences/category-icons", { data: { shape: null } });
  }
});

// Budget's one add form, the quick-add drawer (ADR 0019): ?action=new opens it. A half-typed entry survives going
// back through its steps, then saves and shows in Transactions.
test("a half-typed transaction survives moving between steps, then saves", async ({ page }) => {
  const description = `E2E coffee ${Date.now()}`;
  await page.goto("/budget?action=new");
  const drawer = page.getByRole("dialog", { name: "Add transaction" });
  const title = drawer.getByLabel("What was it? (optional)", { exact: true });
  await title.fill(description);
  await drawer.getByRole("button", { name: "Next", exact: true }).click();

  await drawer.getByRole("group", { name: "Categories" }).getByRole("button").first().click(); // picking one moves to Amount
  // A whole amount: the seeded INR account shows no decimals (the account's number format).
  for (const key of ["1", "2"]) await drawer.getByRole("button", { name: key, exact: true }).click();
  await expect(drawer.getByRole("button", { name: "Change amount" })).toContainText("12");

  await drawer.getByRole("button", { name: "Back", exact: true }).click();
  await drawer.getByRole("button", { name: "Back", exact: true }).click();
  await expect(title).toHaveValue(description);

  await drawer.getByRole("button", { name: "Save expense" }).click();
  await expect(drawer).toBeHidden();
  await page.goto("/budget?tab=transactions");
  await expect(page.getByText(description).first()).toBeVisible();
});

// Unsaved changes (ADR 0029, U23): Escape on a half-typed transaction asks first; Keep editing keeps it, Discard closes.
test("closing a half-typed transaction asks before discarding it", async ({ page }) => {
  await page.goto("/budget?action=new");
  const drawer = page.getByRole("dialog", { name: "Add transaction" });
  await drawer.getByLabel("What was it? (optional)", { exact: true }).fill("E2E half-typed");
  await page.keyboard.press("Escape");
  const ask = page.getByRole("alertdialog", { name: "Discard your changes?" });
  await expect(ask).toBeVisible();
  // T31: while it asks, the form behind can't take focus.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("[inert]"))).toBe(false);
  await ask.getByRole("button", { name: "Keep editing" }).click();
  await expect(ask).toBeHidden();
  const field = drawer.getByLabel("What was it? (optional)", { exact: true });
  await expect(field).toHaveValue("E2E half-typed");
  await expect(field).toBeFocused(); // T14: focus goes back where it was
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog", { name: "Discard your changes?" }).getByRole("button", { name: "Discard" }).click();
  await expect(drawer).toBeHidden();
});

// On a laptop, Budget's header has Add transaction, so the floating + (Fab phoneOnly) stays hidden there instead of
// covering the right-hand column.
test("Budget shows one Add transaction button on a laptop, in its header", async ({ page }) => {
  await page.goto("/budget");
  await expect(page.getByRole("button", { name: "Add transaction" }).filter({ visible: true })).toHaveCount(1);
});

// ADR 0014: the master password never leaves the browser. A retry finds the vault already set up with the same
// password, so it opens it instead.
test("set up the vault, lock it, open it with the master password", async ({ page }) => {
  const master = "e2e marigold tram ladder 7419 quietly";
  await page.goto("/vault");
  const setUp = page.getByRole("heading", { name: "Choose a master password" });
  const locked = page.getByRole("heading", { name: "Unlock your vault" });
  const masterField = page.getByLabel("Master password", { exact: true });
  // While it loads, the lock screen already says "Unlock your vault"; only a finished check shows one of these.
  await expect(setUp.or(masterField)).toBeVisible();

  if (await setUp.isVisible()) {
    await page.getByLabel("New master password").fill(master);
    await page.getByLabel("Type it again").fill(master);
    await page.getByRole("button", { name: "Set master password" }).click();
    await expect(page.getByLabel("Recovery key")).not.toBeEmpty();
    await page.getByLabel(/saved it somewhere safe/).check();
    await page.getByRole("button", { name: "Open vault" }).click();
  } else {
    await page.getByLabel("Master password", { exact: true }).fill(master);
    await page.getByRole("button", { name: "Open vault" }).click();
    await page.getByRole("button", { name: "Not now" }).click(); // the device-PIN step that follows the master password
  }

  await page.getByRole("button", { name: "Lock vault" }).click();
  await expect(locked).toBeVisible();
  await page.getByLabel("Master password", { exact: true }).fill(master);
  await page.getByRole("button", { name: "Open vault" }).click();
  await expect(page.getByRole("heading", { name: "Choose your 4-digit PIN" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: "Lock vault" })).toBeVisible();
});

// The server sends a member away from admin pages before they render ((dashboard)/layout.tsx).
test("a member opening an admin page lands on their own", async ({ page, browser }) => {
  const made = await page.request.post("/api/settings/users/invites", { data: { role: "MEMBER" } });
  expect(made.ok()).toBeTruthy();
  const { token } = (await made.json()).invite;
  const email = `e2e-member-${Date.now()}@test.local`;
  const password = "e2e-member-pass-123456";
  const joined = await page.request.post("/api/auth/register", { data: { inviteToken: token, name: "E2E member", email, password } });
  expect(joined.status()).toBe(201);

  const member = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const memberPage = await member.newPage();
  await memberPage.addInitScript(() => { try { sessionStorage.setItem("sarvix.splash", "1"); } catch { /* it plays */ } });
  await signIn(memberPage, email, password);
  for (const adminPage of ["/settings", "/vault", "/banking"]) {
    await memberPage.goto(adminPage);
    await expect(memberPage).toHaveURL(/\/budget/);
  }
  // A member has no Settings. Their Account is a grouped list like it, each row its own page (the Telegram-style
  // Settings): only their own things, placeholders that can't be tapped, nothing of the admin's.
  await memberPage.goto("/account");
  const landing = memberPage.getByRole("main");
  for (const row of ["Appearance", "Region & Formats", "Privacy & Security", "Storage", "Help & Support", "Membership", "Planned Features", "About & Legal"]) {
    await expect(landing.getByRole("link", { name: new RegExp(`^${row}`) })).toBeVisible();
  }
  await expect(landing.getByText("Set by your administrator")).toBeVisible(); // Notifications, a placeholder
  await expect(landing.getByRole("link", { name: /^Notifications/ })).toHaveCount(0);
  await expect(memberPage.getByText("System Telemetry")).toHaveCount(0);
  await landing.getByRole("link", { name: /^About & Legal/ }).click();
  await expect(memberPage).toHaveURL(/section=about/);
  await expect(memberPage.getByRole("heading", { name: "About & Legal" })).toBeVisible();
  await memberPage.getByRole("link", { name: "Back to Account" }).click();
  await expect(memberPage).toHaveURL(/\/account$/);
  await memberPage.goto("/account?section=help");
  await expect(memberPage.getByRole("heading", { name: "Contact us" })).toBeVisible();
  await expect(memberPage.getByText("Vault", { exact: true })).toHaveCount(0); // the admin's guides stay out of a member's page
  for (const [section, heading] of [["membership", "Membership"], ["planned", "Planned Features"]]) {
    await memberPage.goto(`/account?section=${section}`);
    await expect(memberPage.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await memberPage.goto("/account?section=security");
  await expect(memberPage.getByText("Two-step sign-in")).toBeVisible();
  await expect(memberPage.getByText("Vault security")).toHaveCount(0); // the admin's Vault isn't a member's
  // ADR 0028: their own profile, saved and still there after a reload; a save that fails keeps what was typed.
  await memberPage.goto("/account?section=profile");
  await memberPage.getByLabel("Full name").fill("E2E Renamed");
  await memberPage.locator("#account-profile").getByRole("button", { name: "Save" }).click();
  await expect(memberPage.locator("#account-profile").getByText("Saved", { exact: true })).toBeVisible();
  await memberPage.reload();
  await expect(memberPage.getByLabel("Full name")).toHaveValue("E2E Renamed");
  await expect(memberPage.getByLabel("Email", { exact: true }).first()).toBeDisabled();
  await memberPage.route("**/api/account", (route) => (route.request().method() === "PATCH" ? route.abort() : route.continue()));
  await memberPage.getByLabel("Full name").fill("Not saved");
  await memberPage.locator("#account-profile").getByRole("button", { name: "Save" }).click();
  await expect(memberPage.getByText(/No connection/)).toBeVisible();
  await expect(memberPage.getByLabel("Full name")).toHaveValue("Not saved");
  await memberPage.goto("/account?section=region");
  await memberPage.getByLabel("Country / region").fill("Canada");
  await memberPage.locator("#account-region").getByRole("button", { name: "Save" }).click();
  await expect(memberPage.locator("#account-region").getByText(/No connection/)).toBeVisible();
  await expect(memberPage.getByLabel("Country / region")).toHaveValue("Canada"); // what was typed stays
  await expect(memberPage.getByText("English only for now")).toBeVisible();
  await memberPage.unroute("**/api/account");
  await memberPage.goto("/account?section=appearance");
  await memberPage.locator("#account-appearance").getByRole("radio", { name: "Blue" }).click();
  await expect(memberPage.getByText("Accent colour saved")).toBeVisible();
  await member.close();
});

// ADR 0029: every page is Pearl Aurora (the stored palette id is still sarvix), and the accent picked in Appearance
// stays after a reload. Ends on teal, the default.
test("the Pearl accent is saved and every page keeps it", async ({ page }) => {
  const saved = () => page.waitForResponse((r) => r.url().includes("/api/settings") && r.request().method() === "PATCH" && r.ok());
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toUpperCase());
  await page.goto("/settings?section=appearance");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "sarvix");
  let save = saved();
  await page.getByRole("radio", { name: "Blue" }).click();
  await save;
  await page.reload();
  expect(await accent()).toBe("#1F6FD1");
  await page.goto("/budget");
  expect(await accent()).toBe("#1F6FD1");

  await page.goto("/settings?section=appearance");
  save = saved();
  await page.getByRole("radio", { name: "Teal" }).click();
  await save;
  expect(await accent()).toBe("#067F7B");
});

// Calendar: dragging and stretching a one-off event on the week grid (components/calendar/TimeGrid.tsx). Each test
// makes its own event today at 10:00-11:00 in the browser's time and deletes it afterwards.
test.describe("calendar drag and resize", () => {
  const HOUR = 48; // px per hour on the grid
  let id = "";
  let title = "";
  const minutes = (page: import("@playwright/test").Page) => page.evaluate(async (eventId) => {
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const to = new Date(from); to.setDate(to.getDate() + 2);
    const rows: { id: string; startsAt: string; endsAt: string | null }[] = await fetch(`/api/calendar?start=${from.toISOString()}&end=${to.toISOString()}`).then((r) => r.json());
    const row = rows.find((r) => r.id === eventId);
    const at = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
    return row ? [at(row.startsAt), row.endsAt ? at(row.endsAt) : null] : null;
  }, id);

  test.beforeEach(async ({ page }, info) => {
    title = `E2E drag ${Date.now()} ${info.workerIndex}`;
    await page.goto("/calendar");
    id = await page.evaluate(async (name) => {
      const start = new Date(); start.setHours(10, 0, 0, 0);
      const end = new Date(start); end.setHours(11);
      const made = await fetch("/api/calendar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: name, startsAt: start.toISOString(), endsAt: end.toISOString() }) });
      return (await made.json()).id as string;
    }, title);
    await page.reload();
    await page.getByRole("group", { name: "Calendar view" }).getByRole("button", { name: "Day", exact: true }).click();
  });
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    if (id) await page.evaluate((eventId) => fetch(`/api/calendar/${eventId}`, { method: "DELETE" }), id);
  });
  const block = (page: import("@playwright/test").Page) => page.locator("[data-event]").filter({ hasText: title });

  test("a click opens the event; a drag moves it an hour after Save", async ({ page }) => {
    const event = block(page);
    await event.scrollIntoViewIfNeeded();
    await event.click();
    await expect(page.getByRole("button", { name: "Edit event" })).toBeVisible();
    await page.getByRole("button", { name: "Close detail" }).click();

    const { x, y } = await centre(event);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + HOUR, { steps: 8 });
    await page.mouse.up();
    const confirm = page.getByRole("group", { name: "Confirm the change" });
    await expect(confirm).toContainText(`Move “${title}”`);
    await expect(page.getByRole("button", { name: "Edit event" })).toHaveCount(0); // the drag didn't open it
    await confirm.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Saved “${title}”` })).toBeVisible();
    expect(await minutes(page)).toEqual([660, 720]);
  });

  test("the bottom edge stretches it; Escape cancels a drag", async ({ page }) => {
    const event = block(page);
    await event.scrollIntoViewIfNeeded();
    const { x, box } = await centre(event);
    await page.mouse.move(x, box.y + box.height - 2);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height - 2 + HOUR / 2, { steps: 6 });
    await page.mouse.up();
    const confirm = page.getByRole("group", { name: "Confirm the change" });
    await expect(confirm).toContainText(`Change “${title}”`);
    await confirm.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    expect(await minutes(page)).toEqual([600, 690]);

    const again = await centre(block(page));
    await page.mouse.move(again.x, again.y);
    await page.mouse.down();
    await page.mouse.move(again.x, again.y + HOUR * 2, { steps: 8 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(page.getByRole("status").filter({ hasText: "Move cancelled" })).toBeVisible();
    await expect(confirm).toHaveCount(0);
    expect(await minutes(page)).toEqual([600, 690]);
  });

  test("a failed save puts the event back and says why", async ({ page }) => {
    await page.route(`**/api/calendar/${id}`, (route) => route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Simulated failure" }) }) : route.continue());
    const event = block(page);
    await event.scrollIntoViewIfNeeded();
    const { x, y } = await centre(event);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + HOUR, { steps: 8 });
    await page.mouse.up();
    await page.getByRole("group", { name: "Confirm the change" }).getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("alert").filter({ hasText: `Couldn't save “${title}”: Simulated failure.` })).toBeVisible();
    expect(await minutes(page)).toEqual([600, 660]);
  });
});

// Saving the profile says what happened: saved, or the server's reason with the form still filled in.
test("Settings: a save that fails says why, and one that works says so", async ({ page }) => {
  await page.goto("/settings?section=account");
  const save = page.getByRole("button", { name: /^Save/ }).first();
  await page.route("**/api/settings", (route) => route.request().method() === "PATCH" ? route.fulfill({ status: 400, json: { error: "That name is too long" } }) : route.continue());
  await save.click();
  await expect(page.getByRole("status").filter({ hasText: "That name is too long" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await page.unroute("**/api/settings");
  await save.click();
  await expect(page.getByRole("status").filter({ hasText: "Settings saved" })).toBeVisible();
});

// Settings (docs/settings-redesign): the landing shows the profile once and no form; Edit profile and each row open a
// panel that replaces it, with a visible way back; More holds Help & Support, Automation & Shortcuts, Home & Sidebar,
// Modules and About & Legal; an old ?section=more bookmark still opens Modules › Cashflow; browser back works.
test("Settings: landing, panels, More and the ways back", async ({ page }) => {
  await page.goto("/settings");
  const landing = page.getByRole("navigation", { name: "Settings sections" });
  await expect(page.getByRole("link", { name: "Edit profile" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Edit profile" })).toHaveCount(0); // never open by default
  for (const row of ["Appearance", "Notifications", "Region & Formats", "Privacy & Security", "Data & Storage", "Sync & Backup", "More", "Members & Access", "System Telemetry"]) {
    await expect(landing.getByRole("link", { name: row, exact: true })).toHaveCount(1);
  }
  await expect(landing.getByRole("link", { name: "Help & Support" })).toHaveCount(0); // only inside More

  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page).toHaveURL(/section=account/);
  await expect(page.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Settings" })).toBeFocused();
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);

  await landing.getByRole("link", { name: "More", exact: true }).click();
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Help & Support/ }).click();
  await expect(page).toHaveURL(/section=contact/);
  await page.getByRole("link", { name: "Back to More" }).click();
  await expect(page).toHaveURL(/section=additional/);
  await page.goBack();
  await expect(page).toHaveURL(/section=contact/);
  await page.goto("/settings?section=additional");
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(landing).toBeVisible();

  await page.getByRole("searchbox", { name: "Search settings" }).fill("licences");
  await page.getByRole("navigation", { name: "Search results" }).getByRole("link", { name: /Credits and licences/ }).click();
  await expect(page).toHaveURL(/section=credits/);
  await expect(page.getByRole("link", { name: "Back to About & Legal" })).toBeVisible();

  await page.goto("/settings?section=more");
  await expect(page).toHaveURL(/section=modules&module=cashflow/);
});

// Batches 5 and 6: reading pages in More, nothing to buy, and a bug report that goes through Support.
test("Membership and Planned Features only inform, and Back returns to More", async ({ page }) => {
  for (const [id, title] of [["membership", "Membership"], ["planned", "Planned Features"]]) {
    await page.goto("/settings?section=additional");
    await page.getByRole("link", { name: new RegExp(`^${title}`) }).click();
    await expect(page).toHaveURL(new RegExp(`section=${id}`));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    const panel = page.getByRole("main");
    // ADR 0029 (P03, P04): Membership's only such button is the labelled, simulated upgrade; it never takes a payment.
    await expect(panel.getByRole("button", { name: /buy|upgrade|subscribe|pay|checkout|notify me/i })).toHaveCount(id === "membership" ? 1 : 0);
    if (id === "membership") {
      await panel.getByRole("button", { name: "See the upgrade (simulated)" }).click();
      const sheet = page.getByRole("dialog", { name: "Upgrade preview" });
      await sheet.getByRole("button", { name: "Continue (simulated)" }).click();
      await expect(sheet.getByRole("textbox")).toHaveCount(0); // no card or payment field
      await sheet.getByRole("button", { name: "Confirm (simulated)" }).click();
      await expect(page.getByRole("heading", { name: "Nothing was charged" })).toBeVisible();
      await page.getByRole("button", { name: "OK" }).click();
    }
    await expect(panel.getByRole("link", { name: /buy|upgrade|subscribe|pay|checkout/i })).toHaveCount(0);
    await expect(panel.getByRole("textbox")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to More" }).click();
    await expect(page).toHaveURL(/section=additional/);
  }
  await page.goto("/settings?section=membership");
  await expect(page.getByText("Free", { exact: true }).first()).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("searchbox", { name: "Search settings" }).fill("what's new");
  await page.getByRole("link", { name: /Help & Support/ }).click();
  await expect(page.getByRole("heading", { name: "What's new" })).toBeVisible();
});

test("a bug report reaches Support with its kind and the version", async ({ page }) => {
  await page.goto("/settings?section=contact");
  await page.getByRole("button", { name: "Report a bug" }).click();
  await page.getByLabel("Subject").fill("E2E bug");
  await page.getByLabel("Message").fill("It did the wrong thing.");
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/support") && r.method() === "POST");
  await page.getByRole("button", { name: /^Send/ }).click();
  const body = (await sent).postDataJSON() as { subject: string; content: string };
  expect(body.subject).toBe("Bug: E2E bug");
  expect(body.content).toMatch(/^It did the wrong thing\.\n\nVersion \d/);
  await expect(page.getByText(/^Sent\./)).toBeVisible();
});

// T17 (ADR 0029): a menu stays anchored to its button and inside the screen, also after the window turns to portrait.
test("the quick-add menu stays inside the screen, before and after a rotation", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Quick add" }).first().click();
  const menu = page.locator('[data-menu="add"]');
  await expect(menu).toBeVisible();
  const inside = async () => {
    const box = await menu.boundingBox();
    const view = page.viewportSize()!;
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(view.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(view.height + 1);
  };
  await inside();
  await page.setViewportSize({ width: 820, height: 1180 });
  if (await menu.isVisible()) await inside();
});
