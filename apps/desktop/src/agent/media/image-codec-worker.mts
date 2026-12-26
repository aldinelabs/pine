/**
 * Shrinks one PNG at a time on a thread of its own, so the agent process keeps
 * answering. It is a separate entry of vite.agent.config.ts, started by
 * image-codec.ts; tests run this file as it is, so it imports only packages.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parentPort } from "node:worker_threads";
import type { EncodeOptions } from "@jsquash/webp/codec/enc/webp_enc.js";
import createWebpEncoder from "@jsquash/webp/codec/enc/webp_enc_simd.js";
import { PhotonImage } from "@silvia-odwyer/photon-node";

export type SentImageFormat = "webp" | "jpeg";

export interface ShrinkRequest {
  /** The PNG, in base64. */
  data: string;
  format: SentImageFormat;
}

export interface ShrunkImage {
  data: string;
  mimeType: string;
}

/** Where a lossless copy is still too heavy and quality 90 takes over. */
const LOSSLESS_LIMIT_BYTES = 300 * 1024;
const LOSSY_QUALITY = 90;
/** A WebP side can be no longer than this. */
const WEBP_MAX_SIDE = 16_383;
/** Larger pictures take more memory than shrinking them is worth. */
const MAX_PIXELS = 50_000_000;

/** libwebp's own defaults (WebPConfigInit), which its binding wants in full. */
const WEBP_DEFAULTS: EncodeOptions = {
  quality: 75,
  target_size: 0,
  target_PSNR: 0,
  method: 4,
  sns_strength: 50,
  filter_strength: 60,
  filter_sharpness: 0,
  filter_type: 1,
  partitions: 0,
  segments: 4,
  pass: 1,
  show_compressed: 0,
  preprocessing: 0,
  autofilter: 0,
  partition_limit: 0,
  alpha_compression: 1,
  alpha_filtering: 1,
  alpha_quality: 100,
  lossless: 0,
  exact: 0,
  image_hint: 0,
  emulate_jpeg_size: 0,
  thread_level: 0,
  low_memory: 0,
  near_lossless: 100,
  use_delta_palette: 0,
  use_sharp_yuv: 0,
};
/** `exact` keeps the colors under transparent pixels, which a model may see. */
const WEBP_LOSSLESS: EncodeOptions = {
  ...WEBP_DEFAULTS,
  lossless: 1,
  exact: 1,
};
const WEBP_LOSSY: EncodeOptions = {
  ...WEBP_DEFAULTS,
  quality: LOSSY_QUALITY,
};

// Read from the package rather than found by the encoder, which looks for it
// the way a web page would.
const webp = createWebpEncoder({
  noInitialRun: true,
  wasmBinary: readFileSync(
    createRequire(import.meta.url).resolve(
      "@jsquash/webp/codec/enc/webp_enc_simd.wasm",
    ),
  ),
});

/** The size of a still PNG; undefined for an animated or malformed one. */
function stillPngSize(
  png: Buffer,
): { width: number; height: number } | undefined {
  if (png.toString("latin1", 12, 16) !== "IHDR") return undefined;
  for (let offset = 8; offset + 8 <= png.length;) {
    const type = png.toString("latin1", offset + 4, offset + 8);
    if (type === "acTL") return undefined;
    if (type === "IDAT")
      return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
    offset += png.readUInt32BE(offset) + 12;
  }
  return undefined;
}

/** JPEG has no transparency, so the picture is laid on white first. */
function onWhite(pixels: Uint8Array): Uint8Array {
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3];
    if (alpha === 255) continue;
    for (let channel = index; channel < index + 3; channel += 1)
      pixels[channel] = Math.round(
        (pixels[channel] * alpha + 255 * (255 - alpha)) / 255,
      );
    pixels[index + 3] = 255;
  }
  return pixels;
}

function encodeJpeg(
  pixels: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const image = new PhotonImage(onWhite(pixels), width, height);
  try {
    return image.get_bytes_jpeg(LOSSY_QUALITY);
  } finally {
    image.free();
  }
}

async function encodeWebp(
  pixels: Uint8Array,
  width: number,
  height: number,
): Promise<Uint8Array | undefined> {
  const encoder = await webp;
  const lossless = encoder.encode(pixels, width, height, WEBP_LOSSLESS);
  if (lossless && lossless.length <= LOSSLESS_LIMIT_BYTES) return lossless;
  const lossy = encoder.encode(pixels, width, height, WEBP_LOSSY);
  // Flat interfaces are often smaller without loss.
  if (lossless && lossy)
    return lossless.length <= lossy.length ? lossless : lossy;
  return lossless ?? lossy ?? undefined;
}

/** The smaller copy, or undefined when the original is the one to send. */
async function shrink({
  data,
  format,
}: ShrinkRequest): Promise<ShrunkImage | undefined> {
  const png = Buffer.from(data, "base64");
  // A JPEG loses quality, which a small PNG is not worth.
  if (format === "jpeg" && png.length <= LOSSLESS_LIMIT_BYTES) return undefined;
  const size = stillPngSize(png);
  if (!size || size.width * size.height > MAX_PIXELS) return undefined;
  const { width, height } = size;
  if (format === "webp" && Math.max(width, height) > WEBP_MAX_SIDE)
    return undefined;

  const image = PhotonImage.new_from_byteslice(png);
  const pixels = image.get_raw_pixels();
  image.free();
  const shrunk =
    format === "webp"
      ? await encodeWebp(pixels, width, height)
      : encodeJpeg(pixels, width, height);
  if (!shrunk || shrunk.length >= png.length) return undefined;
  return {
    data: Buffer.from(shrunk).toString("base64"),
    mimeType: `image/${format}`,
  };
}

// A picture that cannot be decoded can leave the decoder unusable, so the
// error ends this thread, and image-codec.ts starts another.
parentPort?.on("message", (request: ShrinkRequest) => {
  void shrink(request).then((result) => parentPort?.postMessage({ result }));
});
