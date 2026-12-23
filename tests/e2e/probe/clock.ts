const WRAP = 2 ** 32;

export function latencyMs(capturedAt: number, displayedAt: number): number {
  const elapsed = (((displayedAt % WRAP) - capturedAt) % WRAP) + WRAP;
  const wrapped = elapsed % WRAP;
  return wrapped >= WRAP / 2 ? wrapped - WRAP : wrapped;
}
