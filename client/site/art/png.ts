import { crc32, deflateSync } from "node:zlib";

export type Rgb = readonly [red: number, green: number, blue: number];
export type IndexedImage = { width: number; height: number; pixels: Uint8Array };

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BIT_DEPTH = 4;
const INDEXED_COLOR = 3;

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function header({ width, height }: IndexedImage): Buffer {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = BIT_DEPTH;
  data[9] = INDEXED_COLOR;
  return data;
}

function packRows({ width, height, pixels }: IndexedImage): Buffer {
  const stride = 1 + Math.ceil(width / 2);
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * stride + 1 + (x >> 1);
      const index = pixels[y * width + x] ?? 0;
      rows[at] = (rows[at] ?? 0) | (x % 2 === 0 ? index << 4 : index);
    }
  }
  return rows;
}

export function encodePng(image: IndexedImage, palette: readonly Rgb[]): Buffer {
  if (palette.length > 2 ** BIT_DEPTH) throw new Error("The palette has more than 16 colors");
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header(image)),
    chunk("PLTE", Buffer.from(palette.flat())),
    chunk("IDAT", deflateSync(packRows(image), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
