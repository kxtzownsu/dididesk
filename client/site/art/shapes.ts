export function clamp(value: number, low = 0, high = 1): number {
  return Math.min(high, Math.max(low, value));
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

export function noise(x: number, y: number): number {
  const wave = Math.sin(x * 127.1 + y * 311.7) * 43_758.545_3;
  return wave - Math.floor(wave);
}

export function boxDistance(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  halfWidth: number,
  halfHeight: number,
  radius = 0,
): number {
  const dx = Math.abs(x - centerX) - halfWidth + radius;
  const dy = Math.abs(y - centerY) - halfHeight + radius;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}

export function segmentDistance(
  x: number,
  y: number,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): number {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const along = clamp(((x - fromX) * dx + (y - fromY) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - fromX - dx * along, y - fromY - dy * along);
}
