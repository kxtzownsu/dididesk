import { expect, test } from "bun:test";
import { DEFAULT_TIMING, retryDelay } from "../../src/timing.ts";

test("spreads the first retry over half a second", () => {
  const delays = Array.from(
    { length: 400 },
    () => retryDelay(DEFAULT_TIMING.retryDelaysMs, 0) ?? Number.NaN,
  );
  expect(Math.max(...delays)).toBeLessThanOrEqual(500);
  expect(Math.max(...delays) - Math.min(...delays)).toBeGreaterThan(350);
});

test("backs off after that and then gives up", () => {
  const { retryDelaysMs } = DEFAULT_TIMING;
  const later = retryDelay(retryDelaysMs, 4) ?? Number.NaN;
  expect(later).toBeGreaterThanOrEqual(3200);
  expect(later).toBeLessThanOrEqual(4800);
  expect(retryDelay(retryDelaysMs, retryDelaysMs.length)).toBeNull();
});
