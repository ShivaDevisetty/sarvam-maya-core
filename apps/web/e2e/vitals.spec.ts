import { expect, test } from "./helpers";

// Core Web Vitals in CI (ADR 0029, T24, R03): Web stages runs the production build on its own throwaway database, and
// this measures each main page there with the browser's own PerformanceObserver: Largest Contentful Paint, Cumulative
// Layout Shift, and the long tasks that block input (Total Blocking Time). Phones run with the CPU slowed 4x, as
// Lighthouse's mobile profile does. Nothing is installed and no outside site is touched. This is lab data from a CI
// runner, not field data; Lighthouse itself isn't run (CLAUDE.md allows it only through chrome-devtools on a DEV site).
const PAGES = ["/dashboard", "/budget", "/notes", "/settings"];
const LCP_GOOD = 2500, LCP_LIMIT = 4000, CLS_GOOD = 0.1;

for (const path of PAGES) {
  test(`vitals ${path}`, async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium", "Chromium's PerformanceObserver and CPU throttling");
    if (info.project.name === "vitals-phone") {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    await page.addInitScript(() => {
      const w = window as unknown as { __v: { lcp: number; cls: number; tbt: number } };
      w.__v = { lcp: 0, cls: 0, tbt: 0 };
      new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__v.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__v.cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__v.tbt += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true });
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
    await page.waitForTimeout(1500); // late shifts count too
    const v = await page.evaluate(() => (window as unknown as { __v: { lcp: number; cls: number; tbt: number } }).__v);
    const line = `${info.project.name} ${path}: LCP ${Math.round(v.lcp)} ms${v.lcp <= LCP_GOOD ? " (good)" : ""}, CLS ${v.cls.toFixed(3)}, TBT ${Math.round(v.tbt)} ms`;
    console.log(line);
    info.annotations.push({ type: "vitals", description: line });
    expect(v.cls, `${path} shifts its layout`).toBeLessThan(CLS_GOOD);
    expect(v.lcp, `${path} paints its main content too late`).toBeLessThan(LCP_LIMIT);
  });
}
