import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  bufferByteSource,
  readMediaInfo,
} from "../../lib/previewProperties/mediaInfo";
import { pruneVideoCache } from "./native-video";

/**
 * Videos sent as the file itself, to models that Octavo says watch video.
 * The limits hold for every such model, so none needs a rule of its own.
 */

/** Octavo's limit for one request, which carries the whole conversation. */
export const MAX_REQUEST_BYTES = 20_000_000;
/** Base64 adds a third; this leaves over 1 MB for the rest of the request. */
export const MAX_WHOLE_VIDEO_BYTES = 14_000_000;
/** For all videos of a request together, as Moonshot documents for Kimi. */
export const MAX_WHOLE_VIDEO_SECONDS = 500;

export interface WholeVideo {
  /** Pine's copy, which stays the same when the original changes. */
  file: string;
  sha256: string;
  bytes: number;
  durationSeconds: number;
}

const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;

/**
 * Checks a video against the limits and keeps a copy of it, since every later
 * request sends the same bytes again.
 */
export async function storeWholeVideo(
  cacheDirectory: string,
  source: string,
  size: number,
  now: () => number = Date.now,
): Promise<WholeVideo> {
  const name = path.basename(source);
  if (size > MAX_WHOLE_VIDEO_BYTES) {
    throw new Error(
      `${name} is ${megabytes(size)}; the current model takes a video file of up to ${megabytes(MAX_WHOLE_VIDEO_BYTES)}. Make a smaller copy with a video tool on this computer, by cutting it to the part you need, scaling it down or lowering its bitrate, and attach the copy.`,
    );
  }
  const bytes = await readFile(source);
  const info = await readMediaInfo(bufferByteSource(bytes)).catch(
    () => undefined,
  );
  // A file the provider cannot read would fail every later request as well.
  if (!info?.videoCodec || !info.duration || !Number.isFinite(info.duration)) {
    throw new Error(
      `Pine could not find a video with a known length in ${name}. Convert it to an MP4 file with a video tool on this computer, and attach that.`,
    );
  }
  if (info.duration > MAX_WHOLE_VIDEO_SECONDS) {
    throw new Error(
      `${name} is ${Math.ceil(info.duration)} seconds long; the current model takes up to ${MAX_WHOLE_VIDEO_SECONDS} seconds of video. Cut the part you need into its own file with a video tool on this computer, and attach that.`,
    );
  }
  await pruneVideoCache(cacheDirectory, now);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const directory = path.join(cacheDirectory, sha256);
  const file = path.join(directory, `video${path.extname(source)}`);
  await mkdir(directory, { recursive: true });
  const temporary = path.join(directory, `${randomUUID()}.tmp`);
  await writeFile(temporary, bytes);
  await rename(temporary, file);
  // Attached again, so its time in the cache starts over.
  const today = new Date(now());
  await utimes(directory, today, today);
  return {
    file,
    sha256,
    bytes: bytes.byteLength,
    durationSeconds: info.duration,
  };
}
