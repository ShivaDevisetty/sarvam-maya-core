// How often one account may ask the routes that search its records or reach an outside logo source: `burst` in any five
// minutes, `day` in any 24 hours (lib/rateLimit.ts counts). Set well above what typing and a full page of brands need,
// and low enough that one account can't use up Logo.dev's free 500,000 a month. No @/ imports (check:ratelimit).
export const RATE_WINDOW_MS = 5 * 60_000;
export const RATE_LIMITS = {
  search: { burst: 200, day: 3000 },
  logo: { burst: 300, day: 2000 },
  logoSearch: { burst: 200, day: 1000 },
} as const;
export type LimitKind = keyof typeof RATE_LIMITS;

export const overLimit = (kind: LimitKind, recent: number, today: number) => recent >= RATE_LIMITS[kind].burst || today >= RATE_LIMITS[kind].day;

// The counter's key. Sign-in counts the email someone typed, lower-cased, in the same table, so the capitals here mean
// nobody can run up another account's count by "signing in" with its key.
export const limitKey = (kind: LimitKind, userId: string) => `LIMIT:${kind}:${userId}`;

// What a refused lookup is told, and for how many seconds to stay away (a day's lookups leave the count one by one).
export const refusal = (kind: LimitKind, today: number) =>
  today >= RATE_LIMITS[kind].day
    ? { error: "That's the most lookups allowed in a day. Try again tomorrow.", retryAfter: 86_400 }
    : { error: "Too many lookups for now. Try again in a few minutes.", retryAfter: RATE_WINDOW_MS / 1000 };
