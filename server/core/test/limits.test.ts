import { expect, test } from "bun:test";
import { addressBucket } from "../src/limits/address.ts";
import { RATE_LIMITS } from "../src/limits/limiter.ts";
import { createMemoryRateLimiter } from "../src/limits/memory-limiter.ts";
import { createStoredRelayUsage } from "../src/store/relay-usage.ts";
import { createTestClock } from "./support/clock.ts";
import { createTestDatabase } from "./support/database.ts";

test("the memory limiter counts per rule and key and resets each minute", async () => {
  const clock = createTestClock(0);
  const limiter = createMemoryRateLimiter(clock);
  for (let count = 0; count < RATE_LIMITS["sign-in"]; count += 1) {
    expect(await limiter.consume("sign-in", "a")).toBe(true);
  }
  expect(await limiter.consume("sign-in", "a")).toBe(false);
  expect(await limiter.consume("sign-in", "b")).toBe(true);
  expect(await limiter.consume("pairing-create", "a")).toBe(true);
  clock.advance(60_000);
  expect(await limiter.consume("sign-in", "a")).toBe(true);
});

test("addresses in one IPv6 network share a bucket", () => {
  expect(addressBucket("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
  expect(addressBucket("2001:0db8:0001:0002::ffff")).toBe("2001:db8:1:2::/64");
  expect(addressBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
  expect(addressBucket("::1")).toBe("0:0:0:0::/64");
  expect(addressBucket("::ffff:192.0.2.7")).toBe("192.0.2.7");
  expect(addressBucket("192.0.2.7")).toBe("192.0.2.7");
});

test("stored relay usage adds up per month", async () => {
  const usage = createStoredRelayUsage(createTestDatabase(), 100);
  const december = new Date("2026-12-31T23:59:00Z");
  await usage.record("ada", 60, december);
  expect(await usage.isExhausted("ada", december)).toBe(false);
  await usage.record("ada", 40, december);
  expect(await usage.isExhausted("ada", december)).toBe(true);
  expect(await usage.isExhausted("bob", december)).toBe(false);
  expect(await usage.isExhausted("ada", new Date("2027-01-01T00:00:00Z"))).toBe(false);
});
