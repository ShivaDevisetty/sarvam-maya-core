"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/reportError";

// Errors nothing caught, and promises nobody handled, go to the built-in error log (lib/reportError.ts).
export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError("window", e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError("promise", e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
