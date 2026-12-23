export type Spread = { median: number; p95: number; max: number };

export function spread(values: readonly number[]): Spread {
  const sorted = values.toSorted((left, right) => left - right);
  const rank = (quantile: number) => sorted[Math.ceil(quantile * sorted.length) - 1] ?? Number.NaN;
  return { median: rank(0.5), p95: rank(0.95), max: rank(1) };
}

export type ProbeReport = {
  width: number;
  height: number;
  seconds: number;
  frames: number;
  scheduled: number;
  painted: number;
  paintedFps: number;
  invalid: number;
  repeated: number;
  missedCallbacks: number;
  latency: Spread;
  cost: Spread & { mainThreadShare: number };
};

const fixed = (value: number) => value.toFixed(value < 10 ? 2 : 1);

export function describeReport(report: ProbeReport): string {
  const { latency, cost } = report;
  return [
    `video      ${report.width}x${report.height}, ${fixed(report.paintedFps)} fps painted over ${fixed(report.seconds)} s`,
    `latency    median ${fixed(latency.median)} ms, p95 ${fixed(latency.p95)} ms, max ${fixed(latency.max)} ms`,
    `frames     ${report.scheduled} scheduled, ${report.painted} painted, ${report.frames} seen by the probe, ${report.repeated} repeated, ${report.invalid} unreadable`,
    `probe cost median ${fixed(cost.median)} ms, p95 ${fixed(cost.p95)} ms per frame, ${fixed(cost.mainThreadShare * 100)}% of the main thread`,
  ].join("\n");
}
