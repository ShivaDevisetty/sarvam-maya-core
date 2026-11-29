import { expect, test, type Page } from "@playwright/test";

// The Content-Security-Policy (next.config.js) on every page: any violation fails the run, so the policy can be
// enforced without breaking a page (docs/pending.md P1-1). Browsers report violations of an enforced and a
// report-only policy alike, through the securitypolicyviolation event, which this collects on each page.
const PAGES = ["/dashboard", "/tasks", "/notes", "/calendar", "/fitness", "/profile/journey", "/files", "/identity", "/banking", "/wealth", "/trips", "/budget", "/vault", "/settings", "/account"];

type Violation = { directive: string; blocked: string; source: string };

async function violationsOn(page: Page, path: string) {
  await page.addInitScript(() => {
    const seen: Violation[] = [];
    (window as unknown as { __csp: Violation[] }).__csp = seen;
    document.addEventListener("securitypolicyviolation", (e) => seen.push({ directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile }));
  });
  await page.goto(path);
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {}); // the app keeps polling: 5 s at most
  return page.evaluate(() => (window as unknown as { __csp: Violation[] }).__csp);
}

for (const path of PAGES) {
  test(`csp ${path}`, async ({ page }) => {
    const found = await violationsOn(page, path);
    expect(found, `${path}: ${found.map((v) => `${v.directive} blocked ${v.blocked || "inline"}`).join("; ")}`).toEqual([]);
  });
}

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("csp /login", async ({ page }) => {
    const found = await violationsOn(page, "/login");
    expect(found, found.map((v) => `${v.directive} blocked ${v.blocked || "inline"}`).join("; ")).toEqual([]);
  });
});
