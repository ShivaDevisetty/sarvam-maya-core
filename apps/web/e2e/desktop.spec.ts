import { ADMIN, expect, signIn, test } from "./helpers";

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

test("a half-typed transaction survives hiding amounts, then saves", async ({ page }) => {
  const description = `E2E coffee ${Date.now()}`;
  await page.goto("/budget?action=new");
  await page.getByLabel("Description", { exact: true }).fill(description);
  await page.getByLabel("Amount", { exact: true }).fill("12.34");

  await page.getByRole("button", { name: "Hide amounts" }).click();
  await expect(page.getByRole("button", { name: "Show amounts" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(description);
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("12.34");
  await page.getByRole("button", { name: "Show amounts" }).click();

  await page.getByRole("combobox", { name: /^Category/ }).selectOption({ index: 1 }); // a select's name includes its chosen option
  await page.getByRole("button", { name: "Save transaction" }).click();
  await expect(page.getByText(description).first()).toBeVisible();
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
  await member.close();
});

// ADR 0024: every page is Sarvix, and the accent picked in Appearance stays after a reload. Ends on orange.
test("the Sarvix accent is saved and every page keeps it", async ({ page }) => {
  const saved = () => page.waitForResponse((r) => r.url().includes("/api/settings") && r.request().method() === "PATCH" && r.ok());
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toUpperCase());
  await page.goto("/settings?section=appearance");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "sarvix");
  let save = saved();
  await page.getByRole("radio", { name: "Blue" }).click();
  await save;
  await page.reload();
  expect(await accent()).toBe("#3566E8");
  await page.goto("/budget");
  expect(await accent()).toBe("#3566E8");

  await page.goto("/settings?section=appearance");
  save = saved();
  await page.getByRole("radio", { name: "Orange" }).click();
  await save;
  expect(await accent()).toBe("#EA5F30");
});
