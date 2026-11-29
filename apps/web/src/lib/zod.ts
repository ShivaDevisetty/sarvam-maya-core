import { z } from "zod";

// zod for the whole app: import { z } from "@/lib/zod" (or "./zod" in lib/), never from "zod" directly. Zod 4 speeds up
// object parsing by compiling code with new Function, and probes whether it may; the enforced Content-Security-Policy
// refuses eval, so the probe reports a violation on every page (e2e/csp.spec.ts). jitless skips the probe and the
// compiled path; validation is the same.
z.config({ jitless: true });

export { z };
