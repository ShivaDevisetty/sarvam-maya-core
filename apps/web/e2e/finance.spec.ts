import { expect, test } from "./helpers";

const plan = {
  id: `e2e-finance-${Date.now()}`,
  name: "CI salary plan",
  payday: 15,
  allocations: { bills: 40, savings: 30, discretionary: 30 },
  active: true,
};

test.describe("finance Gate 2 on disposable CI data", () => {
  test.afterEach(async ({ page }) => {
    await page.request.delete("/api/finance/planning", { data: { id: plan.id } });
  });

  test("the five approved web destinations render at phone and desktop widths", async ({ page }) => {
    for (const [tab, label] of [
      ["planning", "Planning & Forecasts"],
      ["remittances", "Remittances"],
      ["subscriptions", "Subscriptions"],
      ["loans", "Loans"],
      ["all-spending", "All Spending"],
    ] as const) {
      await page.goto(`/budget?tab=${tab}`); // not networkidle: the app keeps polling in the background
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  });

  test("salary planning is authenticated, account-owned and CRUD-capable", async ({ page }) => {
    const saved = await page.request.put("/api/finance/planning", { data: plan });
    expect(saved.status()).toBe(200);
    expect((await saved.json()).id).toBe(plan.id);

    const read = await page.request.get("/api/finance/planning");
    expect(read.status()).toBe(200);
    expect((await read.json()).salaryPlans.some((item: { id: string }) => item.id === plan.id)).toBe(true);

    const removed = await page.request.delete("/api/finance/planning", { data: { id: plan.id } });
    expect(removed.status()).toBe(200);
  });

  test("Safe until payday shows its sum once a payday is saved", async ({ page }) => {
    const payday = { ...plan, id: `${plan.id}-payday` };
    expect((await page.request.put("/api/finance/planning", { data: payday })).status()).toBe(200);
    try {
      await page.goto("/budget?tab=planning");
      const card = page.getByRole("region", { name: "Safe until payday" });
      await expect(card.getByText(/^Payday /)).toBeVisible();
      for (const line of ["Less due by payday", "Less goal money in these accounts"]) await expect(card.getByText(line, { exact: true })).toBeVisible();
      await expect(card.getByText(/^(Safe to spend until payday|Short before payday)$/)).toBeVisible();
      // The existing 7-day figure and Can I afford it? are still there.
      await expect(page.getByText("Safe to spend · 7 days", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Can I afford it?" })).toBeVisible();
    } finally {
      await page.request.delete("/api/finance/planning", { data: { id: payday.id } });
    }
  });

  test("a plan save made from an older version is refused, with the plan as it is", async ({ page }) => {
    const own = { ...plan, id: `${plan.id}-version` };
    try {
      const put = (data: object) => page.request.put("/api/finance/planning", { data });
      const one = (await (await put({ ...own, base: 0 })).json()).version;
      const late = await put({ ...own, name: "Late", base: 0 });
      expect(late.status()).toBe(409);
      expect((await late.json()).plan.name).toBe(own.name);
      const two = (await (await put({ ...own, base: one })).json()).version;
      expect(two).toBeGreaterThan(one);
      // An app from before versions sends none, and moves the version on too.
      expect((await (await put(own)).json()).version).toBeGreaterThan(two);
      expect((await put({ ...own, base: two })).status()).toBe(409);
      // Made again after a delete: the old page's version matches nothing.
      await page.request.delete("/api/finance/planning", { data: { id: own.id } });
      expect((await put(own)).status()).toBe(200);
      expect((await put({ ...own, base: one })).status()).toBe(409);
    } finally {
      await page.request.delete("/api/finance/planning", { data: { id: own.id } });
    }
  });

  test("the payday can follow any of the five schedules, and stays after a reload", async ({ page }) => {
    const own = { ...plan, id: `${plan.id}-cadence` };
    expect((await page.request.put("/api/finance/planning", { data: own })).status()).toBe(200);
    try {
      const day = (ahead: number) => new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
      for (const [cadence, schedule] of [
        ["weekly", { cadence: "weekly", anchor: day(2), days: [] }], ["biweekly", { cadence: "biweekly", anchor: day(-5), days: [] }],
        ["twice-monthly", { cadence: "twice-monthly", anchor: null, days: [15, 31] }], ["monthly", { cadence: "monthly", anchor: null, days: [31] }],
        ["irregular", { cadence: "irregular", anchor: day(9), days: [] }],
      ] as const) {
        expect((await page.request.put("/api/finance/planning", { data: { ...own, schedule } })).status(), cadence).toBe(200);
        const safe = await (await page.request.get(`/api/finance/planning?currency=USD&today=${day(0)}`)).json();
        expect(safe.payday > day(0), `${cadence}: ${safe.payday}`).toBe(true);
        expect(safe.safe?.payday).toBe(safe.payday);
        await page.goto("/budget?tab=planning");
        await expect(page.getByLabel("How often you're paid")).toHaveValue(cadence);
        await expect(page.getByRole("region", { name: "Safe until payday" }).getByText(/^Payday /)).toBeVisible();
      }
      for (const schedule of [{ cadence: "weekly", anchor: null, days: [] }, { cadence: "daily", anchor: day(1), days: [] }, { cadence: "monthly", anchor: null, days: [32] }]) {
        expect((await page.request.put("/api/finance/planning", { data: { ...own, schedule } })).status()).toBe(400);
      }
      // A hand-typed payday that has passed gives no figure, and says what to do.
      await page.request.put("/api/finance/planning", { data: { ...own, schedule: { cadence: "irregular", anchor: day(-1), days: [] } } });
      await page.goto("/budget?tab=planning");
      await expect(page.getByText(/last typed payday has passed/)).toBeVisible();
      expect((await page.request.get("/api/finance/planning?currency=XXX&today=2026-12-01")).status()).toBe(400);
    } finally {
      await page.request.delete("/api/finance/planning", { data: { id: own.id } });
    }
  });

  test("the plan is saved with its button, and stays after a reload", async ({ page }) => {
    const own = { ...plan, id: `${plan.id}-button` };
    expect((await page.request.put("/api/finance/planning", { data: own })).status()).toBe(200);
    try {
      await page.goto("/budget?tab=planning");
      const payday = page.getByLabel("Payday", { exact: true });
      await expect(payday).toHaveValue("15");
      await page.getByLabel("bills allocation").fill("41");
      await expect(page.getByText("The shares must add up to 100%.")).toBeVisible();
      await page.getByLabel("savings allocation").fill("29");
      await payday.fill("20");
      await expect(page.getByText("Not saved yet.")).toBeVisible();
      await page.getByRole("button", { name: "Save plan" }).click();
      await expect(page.getByText("Saved", { exact: true })).toBeVisible();
      await payday.fill("21");
      await expect(page.getByText("Saved", { exact: true })).toHaveCount(0);
      await page.reload();
      await expect(payday).toHaveValue("20");
      await expect(page.getByLabel("bills allocation")).toHaveValue("41");
    } finally {
      await page.request.delete("/api/finance/planning", { data: { id: own.id } });
    }
  });

  test("a plan that doesn't load can't be saved over", async ({ page }) => {
    await page.route("**/api/finance/planning", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.goto("/budget?tab=planning");
    await expect(page.getByText("Your plan didn't load. Reload the page to see and change it.")).toBeVisible();
    await expect(page.getByLabel("How often you're paid")).toBeDisabled();
  });

  test("Safe until payday gives no figure when the bills don't load", async ({ page }) => {
    await page.route("**/api/budget/scheduled", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.goto("/budget?tab=planning");
    await expect(page.getByRole("region", { name: "Safe until payday" }).getByText(/didn't load/)).toBeVisible();
  });

  test("Quick Expense saves once, in the account's currency, with India's payment methods", async ({ page }) => {
    const stamp = Date.now();
    const account = await (await page.request.post("/api/expenses/accounts", { data: { name: `E2E quick ${stamp}`, currency: "INR" } })).json();
    const category = await (await page.request.post("/api/expenses/categories", { data: { name: `E2E quick ${stamp}`, group: "Other" } })).json();
    try {
      await page.goto("/budget?action=quick");
      const sheet = page.getByRole("dialog", { name: "Quick expense" });
      await expect(sheet.getByLabel(/^Amount in /)).toBeFocused();
      await sheet.getByLabel("Paid from").selectOption(account.id);
      await expect(sheet.getByRole("button", { name: "UPI", exact: true })).toHaveAttribute("aria-pressed", "true");
      await sheet.getByLabel(/^Amount in /).fill("450");
      await sheet.getByRole("button", { name: /Choose a category/ }).click();
      await sheet.getByRole("listbox").getByRole("button", { name: category.name }).click();
      await sheet.getByRole("button", { name: /^Save / }).click();
      await expect(sheet.getByText("Saved", { exact: true })).toBeVisible();
      const rows = await (await page.request.get(`/api/expenses/transactions?accountId=${account.id}`)).json();
      expect(rows.length).toBe(1);
      expect([Number(rows[0].amount), rows[0].currency, rows[0].paymentMethod]).toEqual([450, "INR", "UPI"]);
      await page.request.delete(`/api/expenses/transactions/${rows[0].id}`);
    } finally {
      await page.request.delete(`/api/expenses/accounts/${account.id}`);
      await page.request.delete(`/api/expenses/categories/${category.id}`);
    }
  });

  test("Quick Expense keeps what was typed when the session has ended or the save fails", async ({ page }) => {
    const stamp = Date.now();
    const account = await (await page.request.post("/api/expenses/accounts", { data: { name: `E2E expired ${stamp}`, currency: "INR" } })).json();
    const category = await (await page.request.post("/api/expenses/categories", { data: { name: `E2E expired ${stamp}`, group: "Other" } })).json();
    try {
      await page.goto("/budget?action=quick");
      const sheet = page.getByRole("dialog", { name: "Quick expense" });
      await sheet.getByLabel("Paid from").selectOption(account.id);
      await sheet.getByLabel(/^Amount in /).fill("450");
      await sheet.getByRole("button", { name: /Choose a category/ }).click();
      await sheet.getByRole("listbox").getByRole("button", { name: category.name }).click();
      let keys: string[] = [];
      let status = 401;
      await page.route("**/api/expenses/transactions", (route) => {
        if (route.request().method() !== "POST") return route.continue();
        keys = [...keys, route.request().postDataJSON().clientKey];
        return route.fulfill({ status, json: { error: status === 401 ? "Unauthorized" : "Try later" } });
      });
      await sheet.getByRole("button", { name: /^Save / }).click();
      await expect(sheet.getByRole("link", { name: "Sign in again" })).toHaveAttribute("target", "_blank");
      await expect(sheet.getByLabel(/^Amount in /)).toHaveValue("450");
      status = 500;
      await sheet.getByRole("button", { name: /^Save / }).click();
      await expect(sheet.getByRole("alert")).toContainText("Try later");
      await expect(sheet.getByLabel(/^Amount in /)).toHaveValue("450");
      expect(new Set(keys).size).toBe(1); // the same entry, the same save key
    } finally {
      await page.request.delete(`/api/expenses/accounts/${account.id}`);
      await page.request.delete(`/api/expenses/categories/${category.id}`);
    }
  });

  test("a statement reconciles only when it matches, and can be reopened", async ({ page }) => {
    const name = `E2E statement ${Date.now()}`;
    const account = await (await page.request.post("/api/expenses/accounts", { data: { name, currency: "INR", openingBalance: 1000.4 } })).json();
    try {
      await page.goto("/budget?tab=accounts");
      const card = page.getByRole("listitem").filter({ hasText: name });
      await card.getByRole("button", { name: "Reconcile with a statement" }).click();
      const panel = card.getByRole("region", { name: `Reconcile ${name}` });
      const balance = panel.getByLabel(/^Closing balance/);
      await balance.fill("900");
      await panel.getByRole("button", { name: "Check" }).click();
      await expect(panel.getByText("-₹100.40")).toBeVisible(); // signed, to the paisa
      await expect(panel.getByRole("button", { name: "Confirm reconciled" })).toHaveCount(0);
      await balance.fill("1000.40");
      await panel.getByRole("button", { name: "Check" }).click();
      // Recorded, but the answer is lost: it isn't called unsaved, and the list shows it.
      await page.route("**/api/expenses/reconciliations", async (route) => { if (route.request().postDataJSON()?.confirm) { await route.fetch(); await route.abort(); } else await route.continue(); });
      await panel.getByRole("button", { name: "Confirm reconciled" }).click();
      await expect(panel.getByText(/It may already be recorded/)).toBeVisible();
      await page.unroute("**/api/expenses/reconciliations");
      const period = panel.getByRole("list", { name: "Reconciled periods" });
      await expect(period).toContainText("Reconciled");
      page.once("dialog", (dialog) => dialog.accept());
      await period.getByRole("button", { name: "Reopen" }).click();
      await expect(period).toHaveCount(0);
      await panel.getByText("History", { exact: true }).click();
      const history = panel.getByRole("list", { name: "Reconciliation history" });
      await expect(history.getByRole("listitem")).toHaveCount(2);
      await expect(history).toContainText("Reopened");
      await expect(history).toContainText("Confirmed");
    } finally {
      await page.request.delete(`/api/expenses/accounts/${account.id}`);
    }
  });

  test("remittances and FX thresholds stay in the signed-in account", async ({ page }) => {
    const remittance = await page.request.post("/api/finance/remittances", { data: {
      recipientAlias: "CI recipient",
      sourceCurrency: "USD",
      destinationCurrency: "INR",
      sourceAmount: 100,
      destinationAmount: 8300,
      feeAmount: 2,
      status: "PLANNED",
    } });
    expect(remittance.status()).toBe(201);
    const remittanceId = (await remittance.json()).id as string;
    const history = await page.request.get("/api/finance/remittances");
    expect(history.status()).toBe(200);
    expect((await history.json()).rows.some((item: { id: string }) => item.id === remittanceId)).toBe(true);
    // Planned money is not in the year's total until it is sent; a status change and a delete stay in the account.
    const before = ((await history.json()).ytd.USD ?? 0) as number;
    const sent = await page.request.patch("/api/finance/remittances", { data: { id: remittanceId, status: "SENT" } });
    expect(sent.status()).toBe(200);
    expect((await sent.json()).status).toBe("SENT");
    expect(((await (await page.request.get("/api/finance/remittances")).json()).ytd.USD ?? 0) as number).toBeCloseTo(before + 102, 2); // 100 sent + 2 fee
    expect((await page.request.patch("/api/finance/remittances", { data: { id: "not-a-real-id", status: "SENT" } })).status()).toBe(404);
    expect((await page.request.delete(`/api/finance/remittances?id=${remittanceId}`)).status()).toBe(204);
    expect((await page.request.delete(`/api/finance/remittances?id=${remittanceId}`)).status()).toBe(404);

    const threshold = await page.request.post("/api/finance/fx-thresholds", { data: {
      baseCurrency: "USD", quoteCurrency: "INR", direction: "AT_OR_ABOVE", rate: 84.25,
    } });
    expect(threshold.status()).toBe(201);
    const thresholdId = (await threshold.json()).id as string;
    const again = await page.request.post("/api/finance/fx-thresholds", { data: { baseCurrency: "USD", quoteCurrency: "INR", direction: "AT_OR_ABOVE", rate: 84.25 } });
    expect(again.status()).toBe(409); // the same target twice is refused, not a 500
    expect(typeof (await threshold.json()).rate).toBe("number");
    const thresholds = await page.request.get("/api/finance/fx-thresholds");
    expect(thresholds.status()).toBe(200);
    expect((await thresholds.json()).some((item: { id: string }) => item.id === thresholdId)).toBe(true);
    expect((await page.request.delete(`/api/finance/fx-thresholds?id=${thresholdId}`)).status()).toBe(204);

    const subscriptions = await page.request.get("/api/budget/subscriptions");
    expect(subscriptions.status()).toBe(200);
    const subscription = (await subscriptions.json())[0] as { id?: string; cancelBy?: string | null; cancelUrl?: string | null; lastUsedAt?: string | null; usageNote?: string | null } | undefined;
    if (subscription?.id) {
      const before = { cancelBy: subscription.cancelBy ?? null, cancelUrl: subscription.cancelUrl ?? null, lastUsedAt: subscription.lastUsedAt ?? null, usageNote: subscription.usageNote ?? null };
      const edit = { id: subscription.id, cancelBy: "2026-12-15", cancelUrl: "https://example.test/cancel", lastUsedAt: "2026-11-20", usageNote: "CI manual check-in" };
      expect((await page.request.patch("/api/budget/subscriptions", { data: edit })).status()).toBe(200);
      const charge = { subscriptionId: subscription.id, amount: 12.34, currency: "USD", chargedOn: "2026-11-22", confirmed: true };
      const firstCharge = await page.request.post("/api/budget/subscription-charges", { data: charge });
      const secondCharge = await page.request.post("/api/budget/subscription-charges", { data: charge });
      expect(firstCharge.status()).toBe(201);
      expect(secondCharge.status()).toBe(201);
      expect((await firstCharge.json()).id).toBe((await secondCharge.json()).id);
      expect((await page.request.patch("/api/budget/subscriptions", { data: { id: subscription.id, ...before } })).status()).toBe(200);
    }
  });

  test("signed-out finance APIs refuse access", async ({ browser, page }) => {
    await page.goto("/budget");
    // No cookies: a new context would otherwise take the project's signed-in storageState.
    const context = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
    const request = context.request;
    for (const path of ["/api/finance/planning", "/api/finance/remittances", "/api/finance/fx-thresholds"]) {
      expect((await request.get(path)).status()).toBe(401);
    }
    await context.close();
  });
});
