import type { Scene } from "../dither.ts";
import { glow } from "./glow.ts";

export type PhoneLayout = {
  width: number;
  height: number;
  screen: { width: number; height: number; top: number };
};

export function phone({ width, height, screen }: PhoneLayout): Scene {
  const light = glow({
    screen: { ...screen, middle: width / 2, corner: 8 },
    deskTop: screen.top + screen.height,
    bottom: height,
    reach: 0.6,
    strength: 0.62,
  });
  return { width, height, light };
}
