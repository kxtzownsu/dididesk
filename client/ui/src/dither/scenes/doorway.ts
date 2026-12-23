import { Field, outside } from "../field";
import { between, pick } from "../random";
import { pointerAt } from "../shapes";
import type { SceneBuilder } from "./types";

export const doorway: SceneBuilder = ({ cols, rows, focus, random }) => {
  const unit = Math.min(rows / 100, cols / 90);
  const center = Math.round(cols * focus);
  const floor = Math.round(rows * 0.66);
  const half = 15 * unit;
  const top = Math.round(Math.max(rows * 0.06, floor - 58 * unit));
  const lean = pick(random, [-1, 1]) * between(random, 0.25, 0.5);
  const hinge = lean > 0 ? -1 : 1;
  const room = new Field(cols, rows);

  room.shade((x, y) => {
    const offset = x + 0.5 - center;
    if (y < floor) {
      const distance = Math.hypot(outside(offset, -half, half), outside(y, top, floor));
      return 0.004 + 0.38 * Math.exp(-distance / (13 * unit));
    }
    const depth = (y - floor) / unit;
    const spread = half + depth * 0.62 * unit;
    const beyond = outside(offset - lean * (y - floor), -spread, spread);
    const pool = 0.86 * Math.exp(-depth / 34) * Math.exp(-beyond / ((1 + depth * 0.09) * unit));
    return 0.004 + pool;
  });
  room.shadeBox(center - half, top, center + half, floor, (_x, y) => {
    return 0.8 + (0.2 * (y - top)) / (floor - top);
  });

  const leaf = 13 * unit;
  const edge = center + hinge * half;
  room.polygon(
    [
      [edge, top],
      [edge + hinge * leaf, top - 5 * unit],
      [edge + hinge * leaf, floor + 7 * unit],
      [edge, floor],
    ],
    () => 0.13,
  );
  const lip = Math.max(1, unit);
  room.box(
    Math.min(edge + hinge * leaf, edge + hinge * (leaf + lip)),
    top - 5 * unit,
    Math.max(edge + hinge * leaf, edge + hinge * (leaf + lip)),
    floor + 7 * unit,
    0.62,
  );

  const motes = Array.from({ length: 34 }, () => ({
    x: between(random, -1, 1),
    y: random(),
    speed: between(random, 0.01, 0.035),
    phase: random() * Math.PI * 2,
  }));

  return (field, seconds) => {
    field.copyFrom(room);
    const height = 25 * unit;
    const hover = Math.sin(seconds * 0.9) * 1.2 * unit;
    const x = center - height * 0.3 + Math.sin(seconds * 0.35) * 2.5 * unit;
    const y = floor - height - 3 * unit + hover;
    const shadow = pointerAt(0, 0, height * 1.5).map(([px, py]) => {
      const fall = height * 1.5 - py;
      return [x + px * 1.1 + lean * fall, floor + 2 * unit - hover * 0.5 + fall * 0.72] as const;
    });
    field.polygon(shadow, (light) => light * 0.38);
    field.polygon(pointerAt(x, y, height), () => 0.03);
    for (const mote of motes) {
      const rise = (mote.y + seconds * mote.speed) % 1;
      const wander = Math.sin(seconds * 0.4 + mote.phase) * 2;
      field.dot(
        center + (mote.x * 34 + wander) * unit,
        floor + (24 - rise * 74) * unit,
        0.9 * Math.sin(rise * Math.PI),
      );
    }
  };
};
