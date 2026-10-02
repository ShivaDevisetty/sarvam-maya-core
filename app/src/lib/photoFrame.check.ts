// Checks the photo framing maths. Run: npm run check:photoframe
import assert from "node:assert/strict";
import { FRAME_FRAGMENT, layout, parsePhoto, photoUrl } from "./photoFrame";

// Round trip through the URL fragment; centred photos keep a plain URL.
const url = photoUrl("/api/files/abc?inline=1", { z: 1.6, x: -0.2, y: 0.35 });
assert.equal(url, "/api/files/abc?inline=1#z=1.60&x=-0.20&y=0.35");
assert.ok(FRAME_FRAGMENT.test(url.slice(url.indexOf("#"))));
assert.deepEqual(parsePhoto(url), { src: "/api/files/abc?inline=1", frame: { z: 1.6, x: -0.2, y: 0.35 } });
assert.equal(photoUrl(url, { z: 1, x: 0, y: 0 }), "/api/files/abc?inline=1");
assert.deepEqual(parsePhoto("/x.webp#z=9&x=5&y=-5").frame, { z: 4, x: 1, y: -1 }); // clamped

// A 2:1 photo at zoom 1 covers the circle: 200% wide, centred; x = 1 shows its left edge (left = 0).
assert.deepEqual(layout(2, { z: 1, x: 0, y: 0 }), { w: 200, h: 100, left: -50, top: 0 });
assert.equal(layout(2, { z: 1, x: 1, y: 0 }).left, 0);
assert.equal(layout(2, { z: 1, x: -1, y: 0 }).left, -100);
// A square photo at zoom 2 can move half its size either way.
assert.deepEqual(layout(1, { z: 2, x: 0, y: 1 }), { w: 200, h: 200, left: -50, top: 0 });

console.log("photo frame checks passed");
