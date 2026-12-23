import type { Field } from "../field";
import type { Random } from "../random";

export type SceneSetup = {
  cols: number;
  rows: number;
  focus: number;
  random: Random;
};

export type SceneFrame = (field: Field, seconds: number) => void;

export type SceneBuilder = (setup: SceneSetup) => SceneFrame;
