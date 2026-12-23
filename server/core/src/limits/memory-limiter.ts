import type { Clock } from "../support/clock.ts";
import { RATE_LIMIT_PERIOD_SECONDS, RATE_LIMITS, type RateLimiter } from "./limiter.ts";

const PERIOD_MS = RATE_LIMIT_PERIOD_SECONDS * 1000;

export function createMemoryRateLimiter(clock: Clock): RateLimiter {
  let period = 0;
  let counts = new Map<string, number>();
  return {
    consume(rule, key) {
      const current = Math.floor(clock.now().getTime() / PERIOD_MS);
      if (current !== period) {
        period = current;
        counts = new Map();
      }
      const bucket = `${rule}\n${key}`;
      const count = counts.get(bucket) ?? 0;
      if (count >= RATE_LIMITS[rule]) return Promise.resolve(false);
      counts.set(bucket, count + 1);
      return Promise.resolve(true);
    },
  };
}
