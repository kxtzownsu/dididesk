import type { Scene } from "../dither.ts";
import { desk } from "./desk.ts";
import { type Door, field } from "./field.ts";

const PLATFORM_DOORS: readonly Door[] = [
  { at: 1 / 6, open: true },
  { at: 0.5, open: false },
  { at: 5 / 6, open: false },
];

export const SCENES: Record<string, Scene> = {
  "desk-1119": desk({ width: 720, height: 330, screen: { width: 373, height: 207, top: 44 } }),
  "desk-840": desk({ width: 500, height: 330, screen: { width: 280, height: 207, top: 44 } }),
  "desk-690": desk({ width: 400, height: 330, screen: { width: 230, height: 207, top: 44 } }),
  "desk-330": desk({ width: 260, height: 310, screen: { width: 110, height: 200, top: 40 } }),
  doorway: field({ width: 400, height: 200, doors: [{ at: 0.68, open: true }] }),
  "platforms-wide": field({ width: 413, height: 150, doorHeight: 66, doors: PLATFORM_DOORS }),
  "platforms-narrow": field({ width: 164, height: 100, doorHeight: 46, doors: PLATFORM_DOORS }),
  "closed-door": field({ width: 800, height: 160, doors: [{ at: 0.5, open: false }] }),
};
