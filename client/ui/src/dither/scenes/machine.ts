import { Field } from "../field";
import { between, pick } from "../random";
import { moon, stars } from "../shapes";
import type { SceneBuilder } from "./types";

const BODIES = ["monitor", "laptop", "allInOne"] as const;
const PICTURES = ["window", "split", "diagonal", "sunrise", "bars"] as const;

type Picture = (typeof PICTURES)[number];

function screenLight(picture: Picture, u: number, v: number, tilt: number): number {
  switch (picture) {
    case "window":
      return u > 0.2 + tilt * 0.2 && u < 0.8 && v > 0.25 && v < 0.85 ? 1 : 0.5;
    case "split":
      return u < 0.35 + tilt * 0.3 ? 0.98 : 0.48 + 0.2 * v;
    case "diagonal":
      return u + v * 0.7 < 0.5 + tilt * 0.6 ? 0.98 : 0.45;
    case "sunrise":
      return Math.hypot(u - 0.25 - tilt * 0.5, (v - 1) * 0.8) < 0.45 ? 1 : 0.4 + 0.2 * v;
    case "bars":
      return Math.floor(v * 4.99) % 2 === 0 && u < 0.55 + 0.4 * tilt ? 1 : 0.42;
  }
}

export const machine: SceneBuilder = ({ cols, rows, random }) => {
  const body = pick(random, BODIES);
  const picture = pick(random, PICTURES);
  const tilt = random();
  const scene = new Field(cols, rows);
  const unit = Math.min(cols, rows) / 22;
  const side = pick(random, [-1, 1]);
  const center = cols / 2;
  const table = Math.round(rows * between(random, 0.76, 0.84));
  const lamp = { x: center + side * 6 * unit, y: 6 * unit };
  const wall = between(random, 0.16, 0.3);

  scene.shade((x, y) =>
    y < table
      ? wall * Math.exp(-Math.hypot(x - lamp.x, y - lamp.y) / (9 * unit)) + 0.1
      : 0.36 * Math.exp(-(y - table) / (2 * unit)) + 0.05,
  );
  stars(scene, random, table - 8 * unit, 6);
  if (random() > 0.45) moon(scene, center + side * 7.5 * unit, 3.6 * unit, 2.2 * unit);

  const half = Math.round((body === "laptop" ? 6.4 : 7) * unit);
  const height = Math.round((body === "allInOne" ? 8 : 8.6) * unit);
  const bottom = Math.round(table - (body === "laptop" ? 1 : 3) * unit);
  const rim = Math.max(1, Math.round(unit));
  const left = Math.round(center) - half;
  const right = Math.round(center) + half;
  const top = bottom - height;
  const chin = body === "allInOne" ? 2 * rim : rim;

  scene.box(left - rim, top - rim, right + rim, bottom + chin - rim, 0);
  scene.shadeBox(left, top, right, bottom - rim, (x, y) =>
    screenLight(picture, (x - left) / (right - left), (y - top) / (bottom - rim - top), tilt),
  );
  if (body === "laptop") {
    scene.box(left - 2 * rim, table - rim, right + 2 * rim, table, 0.75);
  } else {
    scene.box(center - rim, bottom + chin - rim, center + rim, table, 0.3);
    scene.box(center - 3 * rim, table - rim, center + 3 * rim, table, 0.7);
  }
  return (field) => field.copyFrom(scene);
};
