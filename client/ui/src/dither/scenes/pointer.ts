import { Field, smooth } from "../field";
import { between, pick } from "../random";
import { pointerAt } from "../shapes";
import type { SceneBuilder } from "./types";

const CROSSING_SECONDS = 14;
const ECHOES = 5;

export const pointer: SceneBuilder = ({ cols, rows, focus, random }) => {
  const unit = Math.min(rows / 100, cols / 110);
  const height = 38 * unit;
  const phase = random() * Math.PI * 2;
  const climb = pick(random, [-1, 1]) * between(random, 10, 17) * unit;
  const swell = between(random, 0.8, 1.2);
  const field = new Field(cols, rows);

  field.shade((x, y) => {
    const u = x / unit / 26;
    const v = y / unit / 15;
    const wave =
      Math.sin(u * swell + Math.sin(v * 0.7 + phase) * 1.4) +
      Math.sin(v * 1.3 + Math.sin(u * 0.6 - phase) * 1.8) +
      Math.sin((u + v) * 0.8 + phase * 2);
    const ridge = 1 - Math.abs(wave) / 3;
    return 0.26 * ridge ** 5 * (0.35 + (0.65 * y) / rows);
  });

  const positionAt = (progress: number) => {
    const across = smooth(progress) - 0.5;
    return {
      x: cols * focus + across * Math.min(cols * 0.8, 230 * unit) - height * 0.3,
      y: rows * 0.5 - height * 0.5 + Math.sin(across * Math.PI * 2 + phase) * climb,
    };
  };

  return (frame, seconds) => {
    const cycle = (seconds / CROSSING_SECONDS) % 2;
    const progress = cycle < 1 ? cycle : 2 - cycle;
    const step = cycle < 1 ? 1 : -1;
    const now = positionAt(progress);
    const heart = { x: now.x + height * 0.25, y: now.y + height * 0.45 };
    frame.copyFrom(field);
    frame.shade((x, y, light) => {
      const distance = Math.hypot(x - heart.x, y - heart.y) / unit;
      const lamp = Math.exp(-distance / 24);
      return light * (0.55 + 3 * lamp) + 0.14 * lamp;
    });
    const rim = 1.8 * unit;
    for (let echo = ECHOES; echo > 0; echo -= 1) {
      const past = Math.min(1, Math.max(0, progress - step * echo * 0.062));
      const { x, y } = positionAt(past);
      const glow = 0.62 * (1 - echo / (ECHOES + 1)) ** 1.3;
      frame.polygon(pointerAt(x - rim, y - rim * 1.9, height + rim * 3.4), (light) => light * 0.2);
      frame.polygon(pointerAt(x, y, height), () => glow);
    }
    frame.polygon(pointerAt(now.x - rim, now.y - rim * 1.9, height + rim * 3.4), () => 0.02);
    frame.polygon(pointerAt(now.x, now.y, height), () => 1);
  };
};
