import { test } from "@playwright/test";

// Design reviews, by hand only (Actions > Web stages > Run workflow > screens): a full-page picture of every page at a
// phone and a laptop width, on CI's throwaway database with the seeded test data, uploaded as the "screens" artifact.
// Skipped in every other run.
test.skip(!process.env.SCREENS, "Only when SCREENS=1");

const PAGES = ["/dashboard", "/tasks", "/notes", "/calendar", "/fitness", "/profile/journey", "/files", "/identity", "/banking", "/trips", "/budget", "/vault", "/settings", "/settings?section=account", "/settings?section=security", "/settings?section=additional", "/settings?section=region", "/settings?section=contact", "/settings?section=membership", "/settings?section=planned", "/account"];
// A view inside a page that the address alone doesn't open: [file name, path, the button to press].
const VIEWS: [string, string, string][] = [["calendar-month", "/calendar", "Month"], ["budget-all-spending", "/budget", "All Spending"]];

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
