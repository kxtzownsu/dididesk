import { resolve } from "node:path";
import { dither } from "../art/dither.ts";
import { PALETTE } from "../art/palette.ts";
import { encodePng } from "../art/png.ts";
import { SCENES } from "../art/scenes/index.ts";

const OUTPUT = resolve(import.meta.dirname, "../src/art");

for (const [name, scene] of Object.entries(SCENES)) {
  const image = encodePng(dither(scene, PALETTE.length), PALETTE);
  await Bun.write(`${OUTPUT}/${name}.png`, image);
  console.log(`${name}.png ${scene.width}x${scene.height} ${image.length} bytes`);
}
