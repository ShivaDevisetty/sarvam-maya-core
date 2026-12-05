import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

// Design reviews, by hand only (Actions > Web stages > Run workflow > screens): a full-page picture of every page at a
// phone and a laptop width, on CI's throwaway database with the seeded test data, uploaded as the "screens" artifact.
// Skipped in every other run.
test.skip(!process.env.SCREENS, "Only when SCREENS=1");

const PAGES = ["/dashboard", "/tasks", "/notes", "/calendar", "/fitness", "/profile/journey", "/files", "/identity", "/banking", "/trips", "/budget", "/vault", "/settings", "/settings?section=account", "/settings?section=security", "/settings?section=additional", "/settings?section=region", "/settings?section=contact", "/settings?section=membership", "/settings?section=planned", "/account"];
// A view inside a page that the address alone doesn't open: [file name, path, the button to press].
const VIEWS: [string, string, string][] = [["calendar-month", "/calendar", "Month"], ["budget-all-spending", "/budget?tab=budgets", "All Spending"]];

async function shoot(page: import("@playwright/test").Page, project: string, name: string) {
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {}); // the app keeps polling: 5 s at most
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screens/${project}/${name}.png`, fullPage: true });
}

for (const path of PAGES) {
  test(`screen ${path}`, async ({ page }, info) => {
    await page.goto(path);
    await shoot(page, info.project.name, path.slice(1).replace(/\?section=/, "-").replace(/\//g, "-"));
  });
}

// Cashflow › Planning with a payday saved, so Safe until payday shows its sum (the plan is removed again afterwards).
test("screen budget-planning", async ({ page }, info) => {
  const plan = { id: `screens-${info.project.name}`, name: "Screens salary plan", payday: 15, allocations: { bills: 50, savings: 20, discretionary: 30 }, active: true };
  await page.request.put("/api/finance/planning", { data: plan });
  try {
    await page.goto("/budget?tab=planning");
    await page.getByRole("region", { name: "Safe until payday" }).getByText(/^Payday /).waitFor({ timeout: 10_000 }).catch(() => {});
    await shoot(page, info.project.name, "budget-planning");
  } finally {
    await page.request.delete("/api/finance/planning", { data: { id: plan.id } });
  }
});

for (const [name, path, button] of VIEWS) {
  test(`screen ${name}`, async ({ page }, info) => {
    await page.goto(path);
    await page.getByRole("button", { name: button, exact: true }).filter({ visible: true }).first().click();
    await shoot(page, info.project.name, name);
  });
}

// The parts of the consolidated release that no address opens: an import to check, what imports remember, and an account's
// reconciliation history. What each one makes is removed again.
test("screen cashflow-import-reconcile", async ({ page }, info) => {
  const stamp = `${info.project.name} ${Date.now()}`;
  const card = await (await page.request.post("/api/expenses/accounts", { data: { name: `Visa ${stamp}`, currency: "USD", kind: "CREDIT" } })).json();
  const bank = await (await page.request.post("/api/expenses/accounts", { data: { name: `Chequing ${stamp}`, currency: "INR", openingBalance: 1000.4 } })).json();
  const category = await (await page.request.post("/api/expenses/categories", { data: { name: `Coffee ${stamp}`, group: "Other" } })).json();
  try {
    // The importer is a laptop's: phones have no Import statement button.
    if (info.project.name !== "screens-phone") {
      await page.goto("/budget?tab=transactions");
      await page.getByRole("button", { name: "Import statement" }).click();
      const dialog = page.getByRole("dialog", { name: "Import a CSV statement" });
      await dialog.locator('input[type="file"]').setInputFiles({ name: "card.csv", mimeType: "text/csv", buffer: readFileSync(join(__dirname, "../src/lib/fixtures/statements/credit-card.csv")) });
      await dialog.getByLabel("Add to account").selectOption(card.id);
      await dialog.getByText(/look like payments to this card/).waitFor();
      await shoot(page, info.project.name, "cashflow-import");
    }

    await page.request.put("/api/finance/import-settings", { data: { rules: [{ merchant: "sample shop", categoryId: category.id }] } });
    await page.goto("/budget?tab=transactions&view=categories");
    await page.getByRole("button", { name: "Forget sample shop" }).waitFor();
    await shoot(page, info.project.name, "cashflow-import-memory");

    const statement = { accountId: bank.id, periodEnd: new Date().toISOString().slice(0, 10), statementBalance: 1000.4, confirm: true };
    const done = await page.request.post("/api/expenses/reconciliations", { data: statement });
    const period = (await (await page.request.get(`/api/expenses/reconciliations?accountId=${bank.id}`)).json()).history?.[0];
    if (done.ok() && period) await page.request.delete(`/api/expenses/reconciliations?id=${period.id}`);
    await page.goto("/budget?tab=accounts");
    const row = page.getByRole("listitem").filter({ hasText: bank.name });
    await row.getByRole("button", { name: "Reconcile with a statement" }).click();
    await row.getByText("History", { exact: true }).click();
    await row.getByRole("list", { name: "Reconciliation history" }).waitFor();
    await shoot(page, info.project.name, "cashflow-reconcile-history");
  } finally {
    await page.request.delete(`/api/finance/import-settings?merchant=${encodeURIComponent("sample shop")}`);
    for (const { id } of [card, bank]) await page.request.delete(`/api/expenses/accounts/${id}`);
    await page.request.delete(`/api/expenses/categories/${category.id}`);
  }
});

// A member's own Account (ADR 0028), light and dark: a new member each time, in a browser of their own.
test("screen member-account", async ({ page, browser }, info) => {
  const { token } = (await (await page.request.post("/api/settings/users/invites", { data: { role: "MEMBER" } })).json()).invite;
  const email = `screens-${info.project.name}-${Date.now()}@test.local`, password = "screens-member-pass-123456";
  const joined = await page.request.post("/api/auth/register", { data: { inviteToken: token, name: "Aleksandra Wiśniewska-Kowalczyk", email, password } });
  expect(joined.status()).toBe(201);
  const context = await browser.newContext({ ...info.project.use, storageState: { cookies: [], origins: [] } });
  const member = await context.newPage();
  await member.addInitScript(() => { try { sessionStorage.setItem("sarvix.splash", "1"); } catch { /* it plays */ } });
  await signIn(member, email, password);
  for (const theme of ["light", "dark"]) {
    await member.request.patch("/api/account", { data: { theme, nickname: "Ola" } });
    await member.goto("/account");
    await member.getByRole("link", { name: /^Membership/ }).waitFor();
    await shoot(member, info.project.name, `member-account-${theme}`);
  }
  // Each of a member's Account pages, light.
  await member.request.patch("/api/account", { data: { theme: "light" } });
  for (const section of ["profile", "region", "appearance", "security", "storage", "help", "membership", "planned", "about"]) {
    await member.goto(`/account?section=${section}`);
    await member.getByRole("link", { name: "Back to Account" }).waitFor();
    await shoot(member, info.project.name, `member-account-${section}`);
  }
  await context.close();
});
