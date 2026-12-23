import { expect, test } from "bun:test";
import { attributeLosses, type Reception } from "./losses.ts";
import type { ProbeReport } from "./report.ts";

const report: ProbeReport = {
  width: 1920,
  height: 1080,
  seconds: 10,
  frames: 520,
  scheduled: 600,
  painted: 540,
  paintedFps: 54,
  invalid: 0,
  repeated: 0,
  missedCallbacks: 20,
  latency: { median: 30, p95: 40, max: 45 },
  cost: { median: 1, p95: 2, max: 3, mainThreadShare: 0.06 },
};

const before: Reception = { received: 100, decoded: 100, packetsLost: 2, hostFrameRates: [1] };

test("charges every missing frame to the stage that lost it", () => {
  const after: Reception = {
    received: 670,
    decoded: 660,
    packetsLost: 9,
    hostFrameRates: [1, 57, 59],
  };

  expect(attributeLosses(report, before, after)).toEqual({
    notSentByHost: 20,
    lostInNetwork: 10,
    lostInDecoder: 10,
    notPainted: 20,
    callbacksSkipped: 20,
    packetsLost: 7,
  });
});

test("fails loudly without host statistics for the measured window", () => {
  expect(() => attributeLosses(report, before, before)).toThrow("no statistics");
});
