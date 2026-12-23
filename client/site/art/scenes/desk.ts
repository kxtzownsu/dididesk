import type { Scene } from "../dither.ts";
import { boxDistance, clamp, segmentDistance, smoothstep } from "../shapes.ts";

export type DeskLayout = {
  width: number;
  height: number;
  screen: { width: number; height: number; top: number };
};

type Solid = { distance: number; lit: number };

const RIM = 2.2;

function rim(distance: number, strength: number): number {
  return strength * (1 - smoothstep(0, RIM, -distance));
}

export function desk({ width, height, screen }: DeskLayout): Scene {
  const middle = width / 2;
  const halfScreen = screen.width / 2;
  const bottom = screen.top + screen.height;
  const deskTop = bottom + 25;
  const left = middle - halfScreen;
  const right = middle + halfScreen;

  function wall(x: number, y: number): number {
    const distance = Math.max(
      0,
      boxDistance(x, y, middle, screen.top + screen.height / 2, halfScreen, screen.height / 2, 6),
    );
    const falloff = 0.42 * Math.exp(-distance / 16) + 0.36 * Math.exp(-distance / 70);
    return falloff * smoothstep(0, screen.top, y);
  }

  function surface(x: number, y: number): number {
    const depth = (y - deskTop) / (height - deskTop);
    const reach = Math.max(0, Math.abs(x - middle) - halfScreen * (0.82 + depth * 0.3));
    const sheen = Math.exp(-reach / 46) * (0.78 * Math.exp(-depth * 2.1));
    const edge = depth < 0.03 ? 0.12 : 0;
    return (sheen + edge) * (1 - smoothstep(0.72, 1, depth));
  }

  function plant(x: number, y: number): number {
    const potX = left - 26;
    const pot = boxDistance(x, y, potX, deskTop - 11, 13 - (y - deskTop + 22) * 0.16, 13, 2);
    let nearest = pot;
    for (let leaf = 0; leaf < 9; leaf++) {
      const angle = -Math.PI / 2 + (leaf - 4) * 0.3;
      const length = 54 - Math.abs(leaf - 4) * 5 + (leaf % 2) * 8;
      const tipX = potX + Math.cos(angle) * length;
      const tipY = deskTop - 24 + Math.sin(angle) * length;
      const along = clamp(
        ((x - potX) * (tipX - potX) + (y - deskTop + 24) * (tipY - deskTop + 24)) / length ** 2,
      );
      const thickness = 6.2 * Math.sin(Math.PI * along ** 0.75);
      nearest = Math.min(
        nearest,
        segmentDistance(x, y, potX, deskTop - 24, tipX, tipY) - thickness,
      );
    }
    return nearest;
  }

  function lamp(x: number, y: number): number {
    const foot = right + 98;
    const base = boxDistance(x, y, foot, deskTop - 2, 17, 3, 2);
    const lower = segmentDistance(x, y, foot, deskTop - 3, foot + 20, deskTop - 62) - 1.6;
    const upper = segmentDistance(x, y, foot + 20, deskTop - 62, foot - 22, deskTop - 108) - 1.6;
    const joint = Math.hypot(x - foot - 20, y - deskTop + 62) - 3.4;
    const headX = foot - 27;
    const headY = deskTop - 104;
    const tilt = (x - headX) * 0.64 - (y - headY) * 0.77;
    const across = (x - headX) * 0.77 + (y - headY) * 0.64;
    const shade = Math.max(Math.abs(tilt) - 13, Math.abs(across) - 9 + tilt * 0.4);
    return Math.min(base, lower, upper, joint, shade);
  }

  function mug(x: number, y: number): number {
    const center = right + 24;
    const body = boxDistance(x, y, center, deskTop - 11, 10, 13, 2);
    const handle = Math.abs(Math.hypot(x - center - 11, y - deskTop + 12) - 6) - 1.5;
    return Math.min(body, handle);
  }

  function stand(x: number, y: number): number {
    const neck = boxDistance(x, y, middle, bottom + 11, 24, 16);
    const foot = boxDistance(x, y, middle, deskTop, 58, 3, 2);
    return Math.min(neck, foot);
  }

  function solids(x: number, y: number): Solid | null {
    const facing = Math.exp(-Math.max(0, Math.abs(x - middle) - halfScreen) / 62);
    const towardScreen =
      x < middle ? plant(x + 1.5, y) - plant(x - 1.5, y) : lamp(x - 1.5, y) - lamp(x + 1.5, y);
    const shapes = [plant(x, y), lamp(x, y), mug(x, y)];
    const distance = Math.min(...shapes);
    if (distance < 0) {
      const isMug = shapes[2] === distance;
      const turned = isMug ? (x < right + 18 ? 1 : 0.1) : clamp(0.25 + towardScreen * 0.4);
      return { distance, lit: facing * turned };
    }
    const support = stand(x, y);
    return support < 0 ? { distance: support, lit: 0.45 } : null;
  }

  return {
    width,
    height,
    light(x, y) {
      const solid = solids(x, y);
      if (solid && y < deskTop + 3) return rim(solid.distance, solid.lit);
      return y < deskTop ? wall(x, y) : surface(x, y);
    },
  };
}
