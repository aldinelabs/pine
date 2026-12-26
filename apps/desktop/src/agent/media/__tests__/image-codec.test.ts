// @vitest-environment node
import { Worker } from "node:worker_threads";
import { PhotonImage } from "@silvia-odwyer/photon-node";
import { describe, expect, it, vi } from "vitest";
import { ImageCodec } from "../image-codec";
import { flat, noisy, testPng } from "./testPng";

const codec = new ImageCodec();
const photo = testPng(700, 500, noisy());

function decode(base64: string) {
  const image = PhotonImage.new_from_byteslice(Buffer.from(base64, "base64"));
  const decoded = {
    width: image.get_width(),
    height: image.get_height(),
    pixels: Buffer.from(image.get_raw_pixels()),
  };
  image.free();
  return decoded;
}

/** `VP8L` is lossless WebP; `VP8 ` is lossy. */
const webpKind = (base64: string) =>
  Buffer.from(base64, "base64").toString("latin1", 12, 16);

describe("ImageCodec", () => {
  it("keeps every pixel when lossless WebP is small enough", async () => {
    const png = testPng(640, 400, (x, y) =>
      x < 40 ? [200, 40, 40, 0] : flat(x, y),
    );
    const sent = await codec.shrink({ data: png, format: "webp" });
    expect(sent?.mimeType).toBe("image/webp");
    expect(webpKind(sent!.data)).toBe("VP8L");
    expect(sent!.data.length).toBeLessThan(png.length);
    const before = decode(png);
    const after = decode(sent!.data);
    expect([after.width, after.height]).toEqual([640, 400]);
    // Also the colors under transparent pixels.
    expect(after.pixels.equals(before.pixels)).toBe(true);
  });

  it("uses quality 90 above 300 KB, at the same dimensions", async () => {
    const sent = await codec.shrink({ data: photo, format: "webp" });
    expect(webpKind(sent!.data)).toBe("VP8 ");
    expect(sent!.data.length).toBeLessThan(photo.length / 2);
    const { width, height } = decode(sent!.data);
    expect([width, height]).toEqual([700, 500]);
  });

  it("uses JPEG for a service without WebP, on white", async () => {
    const pixel = noisy();
    const png = testPng(700, 500, (x, y) => {
      const [red, green, blue] = pixel(x, y);
      return x < 100 ? [0, 0, 0, 0] : [red, green, blue, 255];
    });
    const sent = await codec.shrink({ data: png, format: "jpeg" });
    expect(sent?.mimeType).toBe("image/jpeg");
    const { width, height, pixels } = decode(sent!.data);
    expect([width, height]).toEqual([700, 500]);
    expect(pixels[0]).toBeGreaterThan(250);
  });

  it("leaves a small PNG alone when only JPEG would do", async () => {
    const png = testPng(640, 400, flat);
    expect(await codec.shrink({ data: png, format: "jpeg" })).toBeUndefined();
  });

  it("gives the same bytes on every thread", async () => {
    const other = new ImageCodec();
    const [first, ...rest] = await Promise.all(
      [codec, codec, other, other].map((each) =>
        each.shrink({ data: photo, format: "webp" }),
      ),
    );
    for (const copy of rest) expect(copy).toEqual(first);
  });

  it("keeps the original when it is already smaller", async () => {
    // Random black and white dots: two colors in a PNG, all edges in a JPEG.
    const dots = noisy();
    const png = testPng(1800, 1600, (x, y) => {
      const value = dots(x, y)[0] % 2 === 0 ? 0 : 255;
      return [value, value, value, 255];
    });
    expect(Buffer.from(png, "base64").length).toBeGreaterThan(300 * 1024);
    expect(await codec.shrink({ data: png, format: "jpeg" })).toBeUndefined();
  });

  it("leaves an animated PNG alone", async () => {
    const png = testPng(640, 400, flat, { animated: true });
    expect(await codec.shrink({ data: png, format: "webp" })).toBeUndefined();
  });

  it("goes on after an image that cannot be decoded", async () => {
    const png = testPng(640, 400, flat);
    const broken = Buffer.from(png, "base64").fill(7, 60, 400);
    const alone = new ImageCodec(undefined, 1);
    const [bad, good] = await Promise.all([
      alone.shrink({ data: broken.toString("base64"), format: "webp" }),
      alone.shrink({ data: png, format: "webp" }),
    ]);
    expect(bad).toBeUndefined();
    expect(good?.mimeType).toBe("image/webp");
  });

  it("keeps the originals when no thread can start", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const throwing = new ImageCodec(() => {
      throw new Error("no threads");
    });
    const dying = new ImageCodec(
      () => new Worker("throw new Error('gone')", { eval: true }),
    );
    for (const each of [throwing, dying])
      expect(
        await each.shrink({ data: photo, format: "webp" }),
      ).toBeUndefined();
  });

  it("lets the process answer while it works", async () => {
    const large = testPng(1600, 1200, noisy(), { level: 1 });
    let ticks = 0;
    const timer = setInterval(() => (ticks += 1), 5);
    await new ImageCodec().shrink({ data: large, format: "webp" });
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(5);
  });
});
