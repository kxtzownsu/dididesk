import { boxDistance, smoothstep } from "../shapes.ts";

export type LitScreen = {
  middle: number;
  top: number;
  width: number;
  height: number;
  corner: number;
};

export type Glow = {
  screen: LitScreen;
  deskTop: number;
  bottom: number;
  reach: number;
  strength: number;
};

export function glow({
  screen,
  deskTop,
  bottom,
  reach,
  strength,
}: Glow): (x: number, y: number) => number {
  const { middle, top, corner } = screen;
  const halfWidth = screen.width / 2;
  const halfHeight = screen.height / 2;

  function wall(x: number, y: number): number {
    const edge = boxDistance(x, y, middle, top + halfHeight, halfWidth, halfHeight, corner);
    const distance = Math.max(0, edge) / reach;
    const falloff = 0.42 * Math.exp(-distance / 16) + 0.36 * Math.exp(-distance / 70);
    return falloff * smoothstep(0, top, y);
  }

  function surface(x: number, y: number): number {
    const depth = (y - deskTop) / (bottom - deskTop);
    const outside = Math.max(0, Math.abs(x - middle) - halfWidth * (0.82 + depth * 0.3)) / reach;
    const sheen = Math.exp(-outside / 46) * (0.78 * Math.exp(-depth * 2.1));
    const edge = depth < 0.03 ? 0.12 : 0;
    return (sheen + edge) * (1 - smoothstep(0.72, 1, depth));
  }

  return (x, y) => strength * (y < deskTop ? wall(x, y) : surface(x, y));
}
