import { test } from "@playwright/test";

// Design reviews, by hand only (Actions > Web stages > Run workflow > screens): a full-page picture of every page at a
// phone and a laptop width, on CI's throwaway database with the seeded test data, uploaded as the "screens" artifact.
// Skipped in every other run.
test.skip(!process.env.SCREENS, "Only when SCREENS=1");

const PAGES = ["/dashboard", "/tasks", "/notes", "/calendar", "/fitness", "/profile/journey", "/files", "/identity", "/banking", "/trips", "/contacts", "/expenses", "/budget", "/vault", "/settings", "/account"];
// A view inside a page that the address alone doesn't open: [file name, path, the button to press].
const VIEWS: [string, string, string][] = [["calendar-month", "/calendar", "Month"], ["expenses-reports", "/expenses", "Reports"]];

async function shoot(page: import("@playwright/test").Page, project: string, name: string) {
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {}); // the app keeps polling: 5 s at most
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screens/${project}/${name}.png`, fullPage: true });
}

for (const path of PAGES) {
  test(`screen ${path}`, async ({ page }, info) => {
    await page.goto(path);
    await shoot(page, info.project.name, path.slice(1).replace(/\//g, "-"));
  });
}

for (const [name, path, button] of VIEWS) {
  test(`screen ${name}`, async ({ page }, info) => {
    await page.goto(path);
    await page.getByRole("button", { name: button, exact: true }).filter({ visible: true }).first().click();
    await shoot(page, info.project.name, name);
  });
}
