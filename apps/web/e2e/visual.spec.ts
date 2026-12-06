import type { Page } from "@playwright/test";
import { expect, test } from "./helpers"; // the start-up screen is skipped, as in every other test

// Visual regression (ADR 0029, O09, P08): pictures of screens whose content doesn't depend on the date or on what other
// tests did, compared pixel by pixel with the baselines in e2e/visual-baseline/ (taken by CI's own Chromium on Linux, the
// only place they're compared). A change over 1% of the pixels fails the run and the report shows the difference; an
// intended change is accepted by replacing the baseline with the picture from that run's report. A baseline that's
// missing is written by the run (playwright.config.ts updateSnapshots: "missing") and uploaded with the report.
const SHOT = { maxDiffPixelRatio: 0.01, animations: "disabled" as const, caret: "hide" as const, fullPage: true };

async function steady(page: Page) {
  // The slow-device check (lib/perfMode.ts) could otherwise drop the aurora wash on a busy runner and change the picture.
  await page.addInitScript(() => { try { sessionStorage.setItem("sarvix.perf", "full"); } catch { /* private mode */ } });
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
}

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("landing page", async ({ page }) => {
    await steady(page);
    await page.goto("/");
    await settle(page);
    await expect(page).toHaveScreenshot("landing.png", SHOT);
  });

  test("sign-in page", async ({ page }) => {
    await steady(page);
    // Reduced motion: the illustration's cards stay still instead of drifting forever, so the picture is the same
    // every run. The form and the cards come in with Framer Motion (JavaScript, which `animations: "disabled"` can't
    // finish), so the picture waits until both are actually on screen; before 6 Dec 2026 it caught them at opacity 0.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login");
    await settle(page);
    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible();
    const shown = (selector: string) =>
      page.evaluate((s) => {
        const found = [...document.querySelectorAll<HTMLElement>(s)];
        // Nothing found counts as not shown, so a renamed class can't quietly bring back the blank picture.
        return found.length > 0 && found.every((el) => {
          for (let e: HTMLElement | null = el; e; e = e.parentElement) if (getComputedStyle(e).opacity !== "1") return false;
          return true;
        });
      }, selector);
    await expect.poll(() => shown("form")).toBe(true);
    await expect.poll(() => shown("section[aria-hidden] .shadow-card")).toBe(true);
    await expect(page).toHaveScreenshot("login.png", SHOT);
  });
});

test("Settings › Membership (simulated pricing)", async ({ page }) => {
  await steady(page);
  await page.goto("/settings?section=membership");
  await settle(page);
  await expect(page.locator("main")).toHaveScreenshot("membership.png", SHOT);
});

test("Settings › Planned Features", async ({ page }) => {
  await steady(page);
  await page.goto("/settings?section=planned");
  await settle(page);
  await expect(page.locator("main")).toHaveScreenshot("planned.png", SHOT);
});

test("the phone's Menu grid", async ({ page }, info) => {
  test.skip(info.project.name !== "visual-phone", "Phones only");
  await steady(page);
  await page.goto("/dashboard");
  await settle(page);
  await page.getByRole("button", { name: "Menu: more modules" }).click();
  const grid = page.getByRole("dialog", { name: "Menu" });
  await expect(grid).toBeVisible();
  await expect(grid).toHaveScreenshot("menu-grid.png", SHOT);
});
