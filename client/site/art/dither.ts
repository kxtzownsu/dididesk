import type { IndexedImage } from "./png.ts";

export type Scene = {
  width: number;
  height: number;
  light: (x: number, y: number) => number;
};

const ORDER = 8;

function threshold(x: number, y: number): number {
  let value = 0;
  for (let bit = 0; bit < 3; bit++) {
    const a = (x >> bit) & 1;
    const b = (y >> bit) & 1;
    value = (value << 2) | ((a ^ b) << 1) | b;
  }
  return (value + 0.5) / (ORDER * ORDER);
}

export function dither({ width, height, light }: Scene, levels: number): IndexedImage {
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const level = Math.min(1, Math.max(0, light(x, y))) * (levels - 1);
      const base = Math.floor(level);
      pixels[y * width + x] = base + (level - base > threshold(x, y) ? 1 : 0);
    }
  }
  return { width, height, pixels };
}
