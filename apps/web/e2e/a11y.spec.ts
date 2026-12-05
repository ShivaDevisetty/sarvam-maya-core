import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Accessibility (axe-core's WCAG 2.0/2.1 A and AA rules) on every page, as the admin on CI's throwaway database.
// Report first (2026-11-21, the owner's choice): each page's findings are printed in the log and attached to the run,
// and nothing fails. Once the first runs are reviewed, list the impacts that should fail a run in ENFORCE.
const ENFORCE: readonly string[] = []; // e.g. ["critical"] or ["critical", "serious"]

const PAGES = ["/dashboard", "/tasks", "/notes", "/calendar", "/fitness", "/profile/journey", "/files", "/identity", "/banking", "/trips", "/budget", "/vault", "/settings", "/settings?section=contact", "/settings?section=membership", "/settings?section=planned", "/account"];

for (const path of PAGES) {
  test(`a11y ${path}`, async ({ page }, info) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {}); // the app keeps polling: 5 s at most
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const found = result.violations.map((v) => ({ id: v.id, impact: v.impact ?? "unknown", nodes: v.nodes.length, help: v.help, url: v.helpUrl }));
    await info.attach(`axe ${path}`, { body: JSON.stringify(found, null, 2), contentType: "application/json" });
    console.log(`a11y ${path}: ${found.length ? found.map((f) => `${f.impact} ${f.id} ×${f.nodes}`).join(", ") : "no violations"}`);
    // Which elements, so a finding can be fixed without guessing (the selector and the start of its HTML).
    for (const v of result.violations) for (const n of v.nodes.slice(0, 6)) console.log(`  ${v.id} ${path}: ${n.target.join(" ")} ${n.html.replace(/\s+/g, " ").slice(0, 140)}`);
    const failing = found.filter((f) => ENFORCE.includes(f.impact));
    if (failing.length) throw new Error(`${path}: ${failing.map((f) => `${f.impact} ${f.id} (${f.help})`).join("; ")}`);
  });
}
