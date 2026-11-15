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

  const from = await centre(sheet.locator("div.cursor-grab"));
  await touchDrag(page, from, { x: from.x, y: from.y + 240 });
  await expect(sheet).toHaveCount(0);
});

// Page headers on narrow phones: the title isn't covered by a button, and the header doesn't scroll sideways.
for (const width of [390, 320]) {
  for (const [path, title] of [["/expenses", "Spending"], ["/banking", "Net Worth"]]) {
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
