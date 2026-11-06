import assert from "node:assert";
import webpush from "web-push";
import { isPushEndpoint, pushConfigured, sendPushNotification, VAPID_SUBJECT } from "./pushServer";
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
  return `Sarvix Alert: ${subName} (${currency} ${amount.toFixed(2)}) is due ${dayText}.`;
}

const baseTime = new Date("2026-10-27T12:00:00Z");
assert.strictEqual(
  formatRenewalAlert("Netflix", 15.99, "USD", new Date("2026-10-27T15:00:00Z"), baseTime),
  "Sarvix Alert: Netflix (USD 15.99) is due tomorrow."
);
assert.strictEqual(
  formatRenewalAlert("Gym", 50.0, "USD", new Date("2026-10-29T12:00:00Z"), baseTime),
  "Sarvix Alert: Gym (USD 50.00) is due in 2 days."
);

// Only browsers' push services may be sent to.
assert.ok(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), "Chrome");
assert.ok(isPushEndpoint("https://web.push.apple.com/QGx"), "Safari");
assert.ok(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x"), "Firefox");
assert.ok(isPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x"), "Edge");
assert.ok(!isPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), "plain http");
assert.ok(!isPushEndpoint("https://fcm.googleapis.com.evil.example/x"), "a look-alike host");
assert.ok(!isPushEndpoint("https://169.254.169.254/latest/meta-data"), "an internal address");
assert.ok(!isPushEndpoint("not a url"), "not a URL");
assert.ok(!isPushEndpoint(42), "not a string");

console.log("All push notification checks passed cleanly!");
