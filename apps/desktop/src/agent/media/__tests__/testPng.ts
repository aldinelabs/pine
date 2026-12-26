import { crc32, deflateSync } from "node:zlib";

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const framed = Buffer.alloc(body.length + 8);
  framed.writeUInt32BE(data.length, 0);
  body.copy(framed, 4);
  framed.writeUInt32BE(crc32(body), body.length + 4);
  return framed;
}

export type Pixel = (
  x: number,
  y: number,
) => [red: number, green: number, blue: number, alpha: number];

/** An RGBA PNG in base64, drawn pixel by pixel. */
export function testPng(
  width: number,
  height: number,
  pixel: Pixel,
  { animated = false, level = 6 } = {},
): string {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1)
      rows.set(pixel(x, y), y * (1 + width * 4) + 1 + x * 4);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    ...(animated ? [chunk("acTL", Buffer.from([0, 0, 0, 2, 0, 0, 0, 0]))] : []),
    chunk("IDAT", deflateSync(rows, { level })),
    chunk("IEND", new Uint8Array()),
  ]).toString("base64");
}

/** Like an interface: flat areas with sharp edges. */
export const flat: Pixel = (x, y) =>
  (x >> 3) % 5 === 0 && (y >> 2) % 3 === 0
    ? [30, 90, 200, 255]
    : [250, 250, 252, 255];

/** Like a photo: a gradient with noise, the same on every run. */
export function noisy(): Pixel {
  let seed = 1;
  const noise = () => {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    return (seed >>> 16) % 24;
  };
  return (x, y) => [
    ((x >> 2) % 200) + noise(),
    ((y >> 2) % 200) + noise(),
    ((x + y) >> 3) % 200,
    255,
  ];
}
