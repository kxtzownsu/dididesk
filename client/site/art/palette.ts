import type { Rgb } from "./png.ts";

const VIOLET_ON_BLACK = [
  "#000000",
  "#0f0629",
  "#1c0b4c",
  "#321684",
  "#4e27c0",
  "#6c40f0",
  "#8b67ff",
  "#ab91ff",
  "#c9b8ff",
  "#f3efff",
];

function toRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export const PALETTE: readonly Rgb[] = VIOLET_ON_BLACK.map(toRgb);
