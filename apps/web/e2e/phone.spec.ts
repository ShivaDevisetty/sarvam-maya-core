import { centre, expect, test, touchDrag } from "./helpers";

// To-Do on a phone: a finger swiped right across a task completes it (SwipeToComplete, tasks/page.tsx), and lifting it
// doesn't open the task's editor.
test("swiping a task right completes it", async ({ page }) => {
  const title = `E2E swipe ${Date.now()}`;
  // In All a new task has no date, so it lands in a day card (in Today it would be the Next up card, which has no swipe).
  await page.goto("/tasks?view=all");
  await page.getByLabel("Add a task").fill(title);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const name = page.getByRole("button", { name: title, exact: true }); // not "Mark … done" or the delete button
  await expect(name).toBeVisible();
  // Into the middle of the screen: below the fold the finger would land off screen or on the bottom navigation.
  await name.evaluate((el) => el.scrollIntoView({ block: "center" }));

  const { box } = await centre(name);
  const y = box.y + box.height / 2;
  await touchDrag(page, { x: box.x + 8, y }, { x: box.x + 168, y });

  await expect.poll(async () => {
    const tasks: { title: string; completed: boolean }[] = await (await page.request.get("/api/tasks")).json();
    return tasks.find((t) => t.title === title)?.completed;
  }).toBe(true);
  await expect(page.getByRole("dialog", { name: `Edit ${title}` })).toHaveCount(0);
});

// A bottom sheet on a phone closes when its handle is dragged down (components/ui/Sheet.tsx).
test("the Log weight sheet closes when its handle is dragged down", async ({ page }) => {
  await page.goto("/fitness");
  await page.getByRole("button", { name: "Log weight" }).filter({ visible: true }).first().click();
  const sheet = page.getByRole("dialog", { name: "Log weight" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-state", "open"); // settled (O05): the handle is where it will stay

  const from = await centre(sheet.locator("div.cursor-grab"));
  await touchDrag(page, from, { x: from.x, y: from.y + 240 });
  await expect(sheet).toHaveCount(0);
});

// Page headers on narrow phones: the title isn't covered by a button, and the header doesn't scroll sideways.
for (const width of [390, 320]) {
  for (const [path, title] of [["/budget", "Cashflow"], ["/banking", "Wealth"]]) {
    test(`${title}'s header fits at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      const problems = await page.evaluate((title) => {
        const h1 = [...document.querySelectorAll("h1")].find((h) => h.textContent?.trim() === title)!;
        const range = document.createRange();
        range.selectNodeContents(h1);
        const text = range.getBoundingClientRect(); // the words themselves, even if they spill out of the h1's box
        const header = h1.parentElement!.parentElement!; // the title sits in a wrapper with its (laptop-only) breadcrumb
        const covered = [...header.querySelectorAll("button, a")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left < text.right && r.right > text.left && r.top < text.bottom && r.bottom > text.top;
        }).map((el) => el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName);
        return { covered, sideways: header.scrollWidth > header.clientWidth + 1 };
      }, title);
      expect(problems).toEqual({ covered: [], sideways: false });
    });
  }
}

// Settings on a phone (docs/settings-redesign): the landing (profile summary, grouped rows), then a screen per
// destination with "Back to Settings". The navigation capsule isn't on Settings.
test("Settings opens a section as its own screen, and back returns to the landing", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Edit profile" })).toBeVisible();
  await expect(page.locator("[data-phone-bar]")).toHaveCount(0);
  await page.getByRole("link", { name: "Sync & Backup" }).click();
  await expect(page).toHaveURL(/section=sync/);
  await expect(page.getByRole("heading", { name: "Back up to Google Drive" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("link", { name: "Sync & Backup" })).toBeVisible();
});

// The quick-add + (QuickAddFab) stays off Settings, whose rows run to the right edge, and elsewhere the page ends above it
// so its last rows can scroll clear of the button.
test("the quick-add + stays off Settings and never covers the end of a page", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Sync & Backup" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quick add" })).toHaveCount(0);

  await page.goto("/tasks");
  const plus = page.getByRole("button", { name: "Quick add" });
  await expect(plus).toBeVisible();
  const top = await plus.evaluate((el) => el.getBoundingClientRect().top);
  // Scrolled to the end, the page's padding below its content reaches up past the button's top edge.
  const room = await page.locator("[data-app-frame] main").first().evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  expect(page.viewportSize()!.height - room).toBeLessThanOrEqual(top);
});

// A long account name is cut short on its card; it never makes every card in the list wider than the screen.
test("account cards stay inside the screen with a long name", async ({ page }) => {
  const made = await page.request.post("/api/expenses/accounts", { data: { name: `Joint everyday chequing account ${Date.now() % 1e6}`, currency: "INR" } }); // under the 60-character limit
  expect(made.status()).toBe(201);
  const account = await made.json();
  try {
    await page.goto("/budget?tab=accounts");
    const card = page.getByRole("listitem").filter({ hasText: "Joint everyday chequing" });
    await expect(card).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect((await card.boundingBox())!.x + (await card.boundingBox())!.width).toBeLessThanOrEqual(width);
    const toggle = (await card.getByRole("switch", { name: "Include in Wealth" }).boundingBox())!; // the control at the right edge
    expect(toggle.x + toggle.width).toBeLessThanOrEqual(width);
  } finally {
    await page.request.delete(`/api/expenses/accounts/${account.id}`);
  }
});

// Pearl navigation (ADR 0029, T01–T03, T05, T07): Menu opens the full-screen grid of the eight modules, a tile opens its
// page; ☰ opens the drawer of Search, Favorites and Recent; a starred page shows under Favorites.
test("Menu opens the module grid and ☰ the shortcuts drawer", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Menu: more modules" }).click();
  const grid = page.getByRole("dialog", { name: "Menu" });
  await expect(grid).toBeVisible();
  for (const name of ["To-Do", "Calendar", "Fitness", "My Journey", "Wealth", "Travel", "Files", "My IDs"]) await expect(grid.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  await grid.getByRole("link", { name: /^To-Do/ }).click();
  await expect(page).toHaveURL(/\/tasks/);

  await page.goto("/budget?tab=goals");
  const star = page.getByRole("button", { name: /to Favorites$/ }).first();
  if ((await star.getAttribute("aria-pressed")) !== "true") await star.click();
  await expect(page.getByRole("button", { name: /from Favorites$/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Open the menu: search, favorites, recent, account" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(drawer.getByRole("link", { name: /Cashflow › Planning › Goals/ })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Search" })).toBeVisible();
  await drawer.getByRole("button", { name: "Close menu" }).click();
  await expect(drawer).toBeHidden();
  await page.request.put("/api/preferences/shortcuts", { data: { favorites: [] } });
});

// Right to left (ADR 0029, U14): Region & Formats › Text direction lays the whole app out from the right. Pages keep
// to the screen, the drawer comes in from the right edge, and the setting goes back to left to right afterwards.
test("right-to-left lays pages out from the right and the drawer comes from the right", async ({ page }) => {
  await page.goto("/settings?section=region");
  await page.getByLabel("Text direction").selectOption("rtl");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  try {
    for (const path of ["/dashboard", "/budget", "/notes", "/settings"]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways in right to left`).toBeLessThanOrEqual(1);
    }
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /Open the menu/ }).first().click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(400); // its slide in
    const box = await drawer.boundingBox();
    expect(box && box.x + box.width).toBeGreaterThan((page.viewportSize()?.width ?? 390) - 2); // against the right edge
  } finally {
    await page.goto("/settings?section=region");
    await page.getByLabel("Text direction").selectOption("ltr");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  }
});
