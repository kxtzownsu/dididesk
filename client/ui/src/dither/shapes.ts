import type { Field, Point } from "./field";
import { between } from "./random";
import type { Random } from "./random";

const POINTER: readonly Point[] = [
  [0, 0],
  [0, 0.7],
  [0.1, 0.7],
  [0.1, 1],
  [0.5, 1],
  [0.5, 0.7],
  [0.7, 0.7],
];

export function pointerAt(x: number, y: number, height: number): Point[] {
  return POINTER.map(([px, py]) => [x + px * height, y + py * height]);
}

export function stars(field: Field, random: Random, bottom: number, count: number): void {
  for (let index = 0; index < count; index += 1) {
    field.dot(random() * field.cols, random() * bottom, between(random, 0.2, 0.85));
  }
}

export function moon(field: Field, x: number, y: number, radius: number): void {
  field.shadeBox(
    x - radius * 3,
    y - radius * 3,
    x + radius * 3,
    y + radius * 3,
    (px, py, light) => {
      const distance = Math.hypot(px + 0.5 - x, py + 0.5 - y);
      if (distance <= radius) {
        const bite = Math.hypot(px + 0.5 - x - radius * 0.55, py + 0.5 - y + radius * 0.25);
        return bite < radius * 0.85 ? Math.max(light, 0.16) : 0.95;
      }
      return light + 0.12 * Math.max(0, 1 - (distance - radius) / (radius * 2));
    },
  );
}
