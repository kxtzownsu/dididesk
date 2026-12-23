import type { ElementSize } from "../lib/use-element-size";

export type DotColumn = { left: number; dots: number; rows: number };

export type DotLayout = { columns: DotColumn[]; rows: number };

export const PITCH = 5;
const DOT = 3;
const MIN_SLOT = PITCH * 3;
const MAX_SLOT = PITCH * 9;

export function mergeValues(values: readonly number[], limit: number): number[] {
  const size = Math.max(1, Math.ceil(values.length / limit));
  const count = Math.ceil(values.length / size);
  return Array.from({ length: count }, (_, index) => {
    const end = values.length - (count - 1 - index) * size;
    return Math.max(...values.slice(Math.max(0, end - size), end));
  });
}

export function layoutDots(
  values: readonly number[],
  max: number | undefined,
  width: number,
  height: number,
): DotLayout {
  const rows = Math.max(1, Math.floor(height / PITCH));
  const shown = mergeValues(values, Math.max(1, Math.floor(width / MIN_SLOT)));
  const ideal = width / Math.max(1, shown.length);
  const slot = Math.max(MIN_SLOT, Math.min(MAX_SLOT, ideal));
  const slots = Math.max(1, Math.round(width / slot));
  const empty = slots - shown.length;
  const dots = Math.max(1, Math.floor(slot / PITCH) - 1);
  const top = max ?? Math.max(0, ...shown);
  const step = (width - dots * PITCH + (PITCH - DOT)) / Math.max(1, slots - 1);
  const columns = Array.from({ length: slots }, (_, index) => {
    const value = shown[index - empty] ?? 0;
    return {
      left: slots === 1 ? 0 : Math.round(index * step),
      dots,
      rows: value > 0 && top > 0 ? Math.max(1, Math.round(Math.min(1, value / top) * rows)) : 0,
    };
  });
  return { columns, rows };
}

export type DotInk = { dim: string; low: string; high: string; peak: string };

function inkFor(row: number, height: number, ink: DotInk): string {
  if (height === 0) return ink.dim;
  if (row === height - 1) return ink.peak;
  return row < height / 2 ? ink.low : ink.high;
}

export function paintDots(
  context: CanvasRenderingContext2D,
  { columns }: DotLayout,
  { width, height, ratio }: ElementSize,
  ink: DotInk,
): void {
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  for (const column of columns) {
    for (let row = 0; row < Math.max(1, column.rows); row += 1) {
      context.fillStyle = inkFor(row, column.rows, ink);
      for (let index = 0; index < column.dots; index += 1) {
        const x = Math.round((column.left + index * PITCH) * ratio) / ratio;
        context.fillRect(x, height - row * PITCH - DOT, DOT, DOT);
      }
    }
  }
}
