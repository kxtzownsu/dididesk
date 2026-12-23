export const TIMING_CELLS = 72;

export type TimingCode = { frame: number; capturedAt: number };

export function timingCellSize(width: number): number {
  return Math.floor(width / 80);
}

export function encodeTimingBits(code: TimingCode): boolean[] {
  const bytes = new Uint8Array(9);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, code.frame >>> 0, true);
  view.setUint32(4, code.capturedAt >>> 0, true);
  bytes[8] = bytes.subarray(0, 8).reduce((sum, byte) => sum ^ byte, 0);
  return Array.from(
    { length: TIMING_CELLS },
    (_, bit) => (((bytes[bit >> 3] ?? 0) >> (bit & 7)) & 1) === 1,
  );
}

export function decodeTimingBits(bits: readonly boolean[]): TimingCode | null {
  if (bits.length !== TIMING_CELLS) return null;
  const bytes = new Uint8Array(9);
  bits.forEach((bit, index) => {
    if (bit) bytes[index >> 3] = (bytes[index >> 3] ?? 0) | (1 << (index & 7));
  });
  if (bytes.reduce((sum, byte) => sum ^ byte, 0) !== 0) return null;
  const view = new DataView(bytes.buffer);
  return { frame: view.getUint32(0, true), capturedAt: view.getUint32(4, true) };
}
