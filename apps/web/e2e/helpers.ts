import { test as base, expect, type Page } from "@playwright/test";

// The seeded admin on CI's throwaway database (stage-web.yml passes them; never a real account).
export const ADMIN = {
  email: process.env.AUDIT_EMAIL ?? "",
  password: process.env.AUDIT_PASSWORD ?? "",
};
if (!ADMIN.email || !ADMIN.password) throw new Error("Set AUDIT_EMAIL and AUDIT_PASSWORD (the seeded admin on CI's database)");

// Every page starts as if the startup screen had already played (components/brand/AppSplash.tsx), so it doesn't cover
// the page for five seconds at the start of each test.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => { try { sessionStorage.setItem("sarvix.splash", "1"); } catch { /* blocked: it plays */ } });
    await use(page);
  },
});
export { expect };

// Waits for the page's scripts first: a click before React has hydrated submits the form natively, not through
// NextAuth.
export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/fitness");
}

// A finger dragged across the screen: real touch events (Chrome DevTools Protocol), so the page sees pointerType
// "touch", as the swipe and the sheet's handle require. Small pauses between moves give it a finger's speed.
export async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  const at = (x: number, y: number) => [{ x, y, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from.x, from.y) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps) });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

export async function centre(locator: ReturnType<Page["locator"]>) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}
