import { expect, test } from "./helpers";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The statement import (Cashflow > Transactions > Import): the warnings, bulk filing, and what it remembers.
const fixture = (name: string) => readFileSync(join(__dirname, "../src/lib/fixtures/statements", name), "utf8");

test.describe("statement import on disposable CI data", () => {
  test("rules and templates are the account's own and can be forgotten", async ({ page }) => {
    const stamp = Date.now();
    const category = await (await page.request.post("/api/expenses/categories", { data: { name: `E2E rule ${stamp}`, group: "Other" } })).json();
    const account = await (await page.request.post("/api/expenses/accounts", { data: { name: `E2E rule ${stamp}`, currency: "INR" } })).json();
    const template = { headers: ["Date", "Narration", `Amount ${stamp}`], map: { date: "Date", description: "Narration", amount: `Amount ${stamp}`, credit: "", category: "" }, dateOrder: "DMY", moneyOut: "negative", accountId: account.id };
    const put = (data: object) => page.request.put("/api/finance/import-settings", { data });
    try {
      expect((await put({ rules: [{ merchant: "sample shop", categoryId: category.id }], template })).status()).toBe(200);
      const saved = await (await page.request.get("/api/finance/import-settings")).json();
      expect(saved.rules).toContainEqual({ merchant: "sample shop", categoryId: category.id });
      expect(saved.templates[0].accountId).toBe(account.id);
      for (const bad of [{ rules: [{ merchant: "sample shop", categoryId: "someone-elses" }] }, { template: { ...template, accountId: "someone-elses" } }, { rules: "all" }, { rules: [{ merchant: "NOT CLEAN 1", categoryId: category.id }] }, { template: { ...template, map: { ...template.map, date: "Nowhere" } } }]) {
        expect((await put(bad)).status(), JSON.stringify(bad)).toBe(400);
      }
      await page.goto("/budget?tab=transactions&view=categories");
      await page.getByRole("button", { name: "Forget sample shop" }).click();
      await expect(page.getByRole("button", { name: "Forget sample shop" })).toHaveCount(0);
      const left = await (await page.request.get("/api/finance/import-settings")).json();
      expect(left.rules.some((rule: { merchant: string }) => rule.merchant === "sample shop")).toBe(false);
    } finally {
      await page.request.delete(`/api/finance/import-settings?template=${encodeURIComponent(template.headers.map((h) => h.toLowerCase()).join("\u001f"))}`);
      await page.request.delete(`/api/finance/import-settings?merchant=${encodeURIComponent("sample shop")}`);
      await page.request.delete(`/api/expenses/accounts/${account.id}`);
      await page.request.delete(`/api/expenses/categories/${category.id}`);
    }
  });

  test("an incomplete statement and a card payment are pointed out before anything is added", async ({ page }) => {
    const stamp = Date.now();
    const card = await (await page.request.post("/api/expenses/accounts", { data: { name: `E2E card ${stamp}`, currency: "USD", kind: "CREDIT" } })).json();
    try {
      await page.goto("/budget?tab=transactions");
      const drop = async (name: string, text: string) => {
        await page.getByRole("button", { name: "Import statement" }).click();
        await page.getByRole("dialog", { name: "Import a CSV statement" }).locator('input[type="file"]').setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
      };
      const dialog = page.getByRole("dialog", { name: "Import a CSV statement" });
      await drop("card.csv", fixture("credit-card.csv"));
      await dialog.getByLabel("Add to account").selectOption(card.id);
      await expect(dialog.getByText(/2 ticked rows look like payments to this card/)).toBeVisible();
      await expect(dialog.getByText("4 of 4 selected")).toBeVisible();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      const rows = fixture("india-upi.csv").split("\n");
      await drop("upi.csv", [...rows.slice(0, 4), ...rows.slice(5)].join("\n"));
      await expect(dialog.getByText(/The statement looks incomplete/)).toBeVisible();
      await dialog.getByLabel(/Only rows to check/).check();
      await expect(dialog.getByRole("button", { name: /^Import \d+ rows?$/ })).toBeEnabled();
    } finally {
      await page.request.delete(`/api/expenses/accounts/${card.id}`);
    }
  });
});
