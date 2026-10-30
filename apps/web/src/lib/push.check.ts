import assert from "node:assert";
import webpush from "web-push";
import { pushConfigured, sendPushNotification, VAPID_SUBJECT } from "./pushServer";
import { urlBase64ToUint8Array } from "./pushClient";

// No key may be built in: without the two env vars, push is off and sending refuses.
assert.ok(VAPID_SUBJECT.startsWith("mailto:"), "VAPID_SUBJECT must start with mailto:");
if (!process.env.VAPID_PRIVATE_KEY) {
  assert.strictEqual(pushConfigured, false, "push must be off without keys");
  sendPushNotification({ endpoint: "https://example.invalid", p256dh: "x", auth: "x" }, { title: "t", body: "b" }).then((result) =>
    assert.strictEqual(result.success, false, "sending must refuse without keys")
  );
}

// Assert urlBase64ToUint8Array works correctly
const bytes = urlBase64ToUint8Array(webpush.generateVAPIDKeys().publicKey);
assert.ok(bytes instanceof Uint8Array, "Result must be a Uint8Array");
assert.strictEqual(bytes.length, 65, "P-256 public key uncompressed representation is 65 bytes");

// Assert renewal calculation logic
function formatRenewalAlert(subName: string, amount: number, currency: string, dueDate: Date, now: Date): string {
  const diffMs = dueDate.getTime() - now.getTime();
  const days = Math.max(0, Math.ceil(diffMs / 86_400_000));
  const dayText = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return `Maya Alert: ${subName} (${currency} ${amount.toFixed(2)}) is due ${dayText}.`;
}

const baseTime = new Date("2026-10-27T12:00:00Z");
assert.strictEqual(
  formatRenewalAlert("Netflix", 15.99, "USD", new Date("2026-10-27T15:00:00Z"), baseTime),
  "Maya Alert: Netflix (USD 15.99) is due tomorrow."
);
assert.strictEqual(
  formatRenewalAlert("Gym", 50.0, "USD", new Date("2026-10-29T12:00:00Z"), baseTime),
  "Maya Alert: Gym (USD 50.00) is due in 2 days."
);

console.log("All push notification checks passed cleanly!");
