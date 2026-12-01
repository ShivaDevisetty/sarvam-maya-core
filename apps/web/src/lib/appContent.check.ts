// npm run check:content: the reading pages' words (data/appContent.json): the phone's copy is the same, nothing promises
// what the product rules out, and nothing that works today is called missing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import content from "../data/appContent.json";

const web = readFileSync(join(__dirname, "../data/appContent.json"), "utf8");
const mobile = readFileSync(join(__dirname, "../../../mobile/assets/app_content.json"), "utf8");
assert.equal(mobile.replace(/\r\n/g, "\n"), web.replace(/\r\n/g, "\n"), "apps/mobile/assets/app_content.json differs: copy apps/web/src/data/appContent.json over it");

// Permanently out (docs/prd.md): no bank sync, AI or payment execution, not even as an idea.
const planned = JSON.stringify(content.planned), membership = JSON.stringify(content.membership);
for (const text of [planned, membership]) assert.doesNotMatch(text, /bank (sync|link|connect)|\bAI\b|assistant|chatbot|\bLLM\b|UPI|pay (a )?bills?|transfer money|stripe|revenuecat|database|developer/i);
// Working today (docs/prd.md): none of it may be listed as missing.
const titles = content.planned.groups.flatMap((group) => group.items.map((item) => item.title));
for (const working of [/exchange.rate/i, /receipt/i, /^forecasts?$/i, /^reports?$/i, /vault passkey/i, /launcher shortcut/i, /bulk/i, /merchant rule/i, /subscription/i, /reconcil/i, /safe until payday/i]) {
  assert.equal(titles.some((title) => working.test(title)), false, `${working} works today`);
}
assert.equal(new Set(titles).size, titles.length);
// Nothing has a date, a price or a button.
assert.doesNotMatch(planned, /\b20\d\d\b|\bQ[1-4]\b|soon|\$|₹|€|£/i);
assert.doesNotMatch(membership, /\b20\d\d\b|\$\d|₹\d|per month|\/mo\b|buy now|checkout|subscribe now/i);
// No address, link or legal text that isn't the app's own.
assert.doesNotMatch(web, /https?:|www\.|@[a-z]+\.[a-z]|privacy policy|terms of (service|use)/i);
assert.equal(content.membership.current, "Free");
assert.ok(content.guides.some((guide) => "admin" in guide) && content.guides.some((guide) => !("admin" in guide)));
for (const list of [content.gettingStarted, content.guides]) for (const item of list) assert.ok(item.title && item.text && item.text.length <= 320, item.title);
console.log("app content: all checks pass");
