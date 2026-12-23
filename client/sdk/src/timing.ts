export type Timing = {
  readyTimeoutMs: number;
  pingIntervalMs: number;
  disconnectGraceMs: number;
  endReasonGraceMs: number;
  statsIntervalMs: number;
  stableAfterMs: number;
  retryDelaysMs: readonly number[];
};

export const DEFAULT_TIMING: Timing = {
  readyTimeoutMs: 10_000,
  pingIntervalMs: 10_000,
  disconnectGraceMs: 3000,
  endReasonGraceMs: 500,
  statsIntervalMs: 1000,
  stableAfterMs: 10_000,
  retryDelaysMs: [0, 500, 1000, 2000, 4000, 8000, 15_000, 15_000, 15_000, 15_000],
};

const JITTER = 0.2;

export function withJitter(delayMs: number): number {
  return delayMs * (1 - JITTER + Math.random() * 2 * JITTER);
}
