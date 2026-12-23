import { expect, test } from "bun:test";
import { inflateSync } from "node:zlib";
import { resolve } from "node:path";
import { dither } from "../art/dither.ts";
import { PALETTE } from "../art/palette.ts";
import { encodePng } from "../art/png.ts";
import { SCENES } from "../art/scenes/index.ts";

test("dithering keeps the average brightness of a flat scene", () => {
  const { pixels } = dither({ width: 64, height: 64, light: () => 0.3 }, 10);
  const average = pixels.reduce((sum, level) => sum + level, 0) / pixels.length / 9;
  expect(average).toBeCloseTo(0.3, 2);
});

test("packs two pixels into each byte, also for odd widths", () => {
  const png = encodePng({ width: 3, height: 1, pixels: Uint8Array.from([1, 2, 9]) }, PALETTE);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([3, 1]);
  const data = png.indexOf("IDAT");
  const length = png.readUInt32BE(data - 4);
  expect([...inflateSync(png.subarray(data + 4, data + 4 + length))]).toEqual([0, 0x12, 0x90]);
});

test.each(Object.keys(SCENES))("%s.png matches its scene", async (name) => {
  const scene = SCENES[name];
  if (!scene) throw new Error(`No scene is named ${name}`);
  const saved = await Bun.file(resolve(import.meta.dirname, `../src/art/${name}.png`)).bytes();
  expect(encodePng(dither(scene, PALETTE.length), PALETTE).equals(saved)).toBe(true);
});
