import type { Clock } from "../../src/support/clock.ts";

export type TestClock = Clock & { advance: (milliseconds: number) => void };

export function createTestClock(start = Date.now()): TestClock {
  let now = start;
  return {
    now: () => new Date(now),
    advance: (milliseconds) => {
      now += milliseconds;
    },
  };
}
