export type Point = readonly [x: number, y: number];

export class Field {
  readonly light: Float32Array;

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.light = new Float32Array(cols * rows);
  }

  copyFrom(source: Field): void {
    this.light.set(source.light);
  }

  shade(paint: (x: number, y: number, light: number) => number): void {
    this.shadeBox(0, 0, this.cols, this.rows, paint);
  }

  shadeBox(
    left: number,
    top: number,
    right: number,
    bottom: number,
    paint: (x: number, y: number, light: number) => number,
  ): void {
    const fromX = Math.max(0, Math.round(left));
    const toX = Math.min(this.cols, Math.round(right));
    const toY = Math.min(this.rows, Math.round(bottom));
    for (let y = Math.max(0, Math.round(top)); y < toY; y += 1) {
      for (let x = fromX; x < toX; x += 1) {
        const index = y * this.cols + x;
        this.light[index] = paint(x, y, this.light[index] ?? 0);
      }
    }
  }

  box(left: number, top: number, right: number, bottom: number, value: number): void {
    this.shadeBox(left, top, right, bottom, () => value);
  }

  dot(x: number, y: number, value: number): void {
    this.shadeBox(
      Math.floor(x),
      Math.floor(y),
      Math.floor(x) + 1,
      Math.floor(y) + 1,
      (_x, _y, light) => Math.max(light, value),
    );
  }

  polygon(points: readonly Point[], paint: (light: number) => number): void {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    this.shadeBox(
      Math.floor(Math.min(...xs)),
      Math.floor(Math.min(...ys)),
      Math.ceil(Math.max(...xs)) + 1,
      Math.ceil(Math.max(...ys)) + 1,
      (x, y, light) => (contains(points, x + 0.5, y + 0.5) ? paint(light) : light),
    );
  }
}

function contains(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  let [lastX, lastY] = points.at(-1) ?? [0, 0];
  for (const [nextX, nextY] of points) {
    const crosses = nextY > y !== lastY > y;
    if (crosses && x < ((lastX - nextX) * (y - nextY)) / (lastY - nextY) + nextX) inside = !inside;
    [lastX, lastY] = [nextX, nextY];
  }
  return inside;
}

export function outside(value: number, low: number, high: number): number {
  return Math.max(low - value, 0, value - high);
}

export function smooth(value: number): number {
  const held = Math.min(1, Math.max(0, value));
  return held * held * (3 - 2 * held);
}
