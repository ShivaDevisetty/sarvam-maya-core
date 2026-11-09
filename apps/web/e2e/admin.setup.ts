import { ADMIN, signIn, test } from "./helpers";

// Signs in once and keeps the session for the other tests (playwright.config.ts, storageState).
test("sign in as the admin", async ({ page }) => {
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.context().storageState({ path: "e2e/.auth/admin.json" });
});
