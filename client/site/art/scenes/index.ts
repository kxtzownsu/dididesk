import type { Scene } from "../dither.ts";
import { desk } from "./desk.ts";
import { type Door, field } from "./field.ts";
import { phone } from "./phone.ts";

const PLATFORM_DOORS: readonly Door[] = [
  { at: 1 / 6, open: true },
  { at: 0.5, open: false },
  { at: 5 / 6, open: false },
];

export const SCENES: Record<string, Scene> = {
  "desk-wide": desk({ width: 720, height: 265, screen: { width: 320, height: 168, top: 44 } }),
  "desk-medium": desk({ width: 400, height: 265, screen: { width: 240, height: 168, top: 44 } }),
  "desk-narrow": desk({ width: 260, height: 233, screen: { width: 110, height: 144, top: 40 } }),
  phone: phone({ width: 240, height: 78, screen: { width: 114, height: 57, top: 9 } }),
  doorway: field({ width: 400, height: 200, doors: [{ at: 0.68, open: true }] }),
  "platforms-wide": field({ width: 320, height: 64, doorHeight: 32, doors: PLATFORM_DOORS }),
  "platforms-narrow": field({ width: 164, height: 60, doorHeight: 30, doors: PLATFORM_DOORS }),
  "closed-door": field({ width: 800, height: 160, doors: [{ at: 0.5, open: false }] }),
};
