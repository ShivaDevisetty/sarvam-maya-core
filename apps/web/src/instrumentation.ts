import type { Instrumentation } from "next";

// Server errors into the built-in error log (lib/errorLog.ts). Next.js runs this in the Edge runtime too (middleware),
// where Prisma and node:crypto can't, so only Node records; the imports sit inside the NEXT_RUNTIME check so the Edge
// build leaves them out. Logging must never become a second error: anything failing here is dropped.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const [{ entryFromServerError }, { recordError }] = await Promise.all([import("@/lib/errorLog"), import("@/lib/errorLogServer")]);
      const release = (process.env.NEXT_PUBLIC_BUILD_ID || "").slice(0, 20) || null;
      await recordError(entryFromServerError(err as Error & { digest?: string }, request.path, context.routeType, release), null);
    } catch {
      // The database may be the thing that failed.
    }
  }
};
