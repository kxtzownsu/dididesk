import type { Scene } from "../dither.ts";
import { clamp, mix, noise, smoothstep } from "../shapes.ts";

export type Door = { at: number; open: boolean };
export type FieldLayout = {
  width: number;
  height: number;
  doors: readonly Door[];
  doorHeight?: number;
};

const STAR_DENSITY = 0.0035;
const FRAME = 2;

export function field({ width, height, doors, doorHeight = height * 0.4 }: FieldLayout): Scene {
  const horizon = height * 0.62;
  const sill = horizon + height * 0.05;
  const top = sill - doorHeight;
  const halfWidth = doorHeight * 0.23;
  const leafWidth = halfWidth * 0.8;
  const placed = doors.map(({ at, open }) => ({ center: at * width, open }));

  function hill(x: number): number {
    const offsets = placed.map(({ center }) => (x - center) / height);
    const nearest = offsets.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
    const plateau = smoothstep(0.06, 0.6, Math.abs(nearest));
    const position = (x - (placed[0]?.center ?? 0)) / height;
    const roll = 0.09 * Math.sin(position * 4.25) + 0.03 * Math.sin(position * 9.5 + 1);
    return horizon + height * 0.03 + height * roll * plateau;
  }

  function halo(x: number, y: number, center: number): number {
    const distance = Math.hypot(x - center, (y - (top + sill) / 2) * 0.8);
    return 0.42 * Math.exp(-distance / (doorHeight * 0.55));
  }

  function sky(x: number, y: number): number {
    const star = noise(x, y) < STAR_DENSITY ? 0.35 + noise(y, x) * 0.6 : 0;
    const dusk = 0.2 * smoothstep(0, horizon, y) ** 2;
    const glow = placed.reduce((sum, door) => sum + (door.open ? halo(x, y, door.center) : 0), 0);
    return Math.max(star * (1 - smoothstep(top, horizon, y)), 0.07 + dusk + glow);
  }

  function beam(x: number, y: number, center: number): number {
    const depth = (y - sill) / (height - sill);
    if (depth < 0) return 0;
    const drift = center - depth * height * 0.4;
    const spread = halfWidth * (1 + depth * 4.4);
    const edge = 1 - smoothstep(spread * 0.86, spread * 1.08, Math.abs(x - drift));
    return edge * mix(0.86, 0.34, depth);
  }

  function pool(x: number, y: number, center: number): number {
    const distance = Math.hypot((x - center) * 0.45, (y - sill) * 1.5);
    return 0.3 * Math.exp(-distance / (doorHeight * 0.34));
  }

  function ground(x: number, y: number): number {
    const depth = clamp((y - horizon) / (height - horizon));
    const grass = 0.05 * noise(Math.floor(x / 2), y);
    return placed.reduce(
      (light, door) =>
        door.open ? Math.max(light + pool(x, y, door.center), beam(x, y, door.center)) : light,
      0.05 * (1 - depth) + grass,
    );
  }

  function openDoor(x: number, y: number, center: number): number | null {
    const across = Math.abs(x - center);
    if (y >= top && y < sill && across < halfWidth) return 1;
    const along = (x - center - halfWidth - FRAME) / leafWidth;
    const leafTop = top - FRAME - along * height * 0.035;
    if (along >= 0 && along <= 1 && y >= leafTop && y < sill + along * height * 0.05) {
      return 0.36 - 0.2 * along;
    }
    return y >= top - FRAME && y < sill && across < halfWidth + FRAME ? 0.02 : null;
  }

  function closedDoor(x: number, y: number, center: number): number | null {
    const across = Math.abs(x - center);
    if (y < top - FRAME || y >= sill || across >= halfWidth + FRAME) return null;
    if (y >= sill - 1 && across < halfWidth) return 0.7;
    if (across >= halfWidth || y < top) return 0.34;
    const knob = Math.hypot(x - center - halfWidth * 0.66, y - (top + sill) / 2 - 2) < 1.6;
    return knob ? 0.6 : 0.03;
  }

  return {
    width,
    height,
    light(x, y) {
      for (const { center, open } of placed) {
        const door = open ? openDoor(x, y, center) : closedDoor(x, y, center);
        if (door !== null) return door;
      }
      return y < hill(x) ? sky(x, y) : ground(x, y);
    },
  };
}
