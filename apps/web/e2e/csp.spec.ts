import { expect, test, type Page } from "@playwright/test";

// The Content-Security-Policy (lib/csp.ts) on every page: any violation fails the run, so the policy can be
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

// P1-2: an inline script with no nonce doesn't run, and each page load has a nonce of its own.
const scriptSrc = (policy: string | undefined) => (policy ?? "").split("; ").find((d) => d.startsWith("script-src")) ?? "";
test("csp: an injected inline script is blocked", async ({ page }) => {
  const first = await page.goto("/tasks"), second = await page.goto("/tasks");
  const [one, two] = [first, second].map((res) => scriptSrc(res?.headers()["content-security-policy"]));
  expect(one).toMatch(/'nonce-[A-Za-z0-9+/]+={0,2}'/);
  expect(one).not.toContain("unsafe-inline");
  expect(one).not.toBe(two);
  const ran = await page.evaluate(async () => {
    const script = document.createElement("script");
    script.textContent = "window.__injected = true";
    document.body.append(script);
    const holder = document.createElement("div");
    holder.innerHTML = '<img src="/nothing-here.png" onerror="window.__injected = true">';
    document.body.append(holder);
    await new Promise((done) => setTimeout(done, 1500));
    return (window as unknown as { __injected?: boolean }).__injected === true;
  });
  expect(ran).toBe(false);
});

test("csp: the saved colours are set before the page is drawn", async ({ page }) => {
  await page.goto("/tasks", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-mode", /light|dark/);
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  // /offline.html is the service worker's page; the last one doesn't exist (Next's own page for that).
  for (const path of ["/login", "/register", "/recover", "/offline.html", "/no-such-page"]) {
    test(`csp ${path}`, async ({ page }) => {
      const found = await violationsOn(page, path);
      expect(found, found.map((v) => `${v.directive} blocked ${v.blocked || "inline"}`).join("; ")).toEqual([]);
    });
  }
  test("the sign-in page still works under the policy", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("data-mode", /light|dark/);
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });
});
