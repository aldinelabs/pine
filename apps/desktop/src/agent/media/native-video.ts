import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type { VideoDecodeResult } from "../../shared/videoDecode";

/**
 * Frames and soundtrack Pine decoded from a video for `read_media`. They are
 * stored once under the agent directory; the transcript keeps only a marker
 * that names the manifest and its hash, and every request rebuilds the same
 * media parts from these files, so the cached prompt prefix stays stable.
 */

export interface VideoManifest {
  source: string;
  durationSeconds: number;
  width: number;
  height: number;
  startSeconds: number;
  endSeconds: number;
  frames: { timestampSeconds: number; file: string; sha256: string }[];
  audio?: {
    file: string;
    sha256: string;
    bytes: number;
    startSeconds: number;
    endSeconds: number;
  };
}

/** Decoded media older than this is removed; the model can attach it again. */
export const VIDEO_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function sha256Hex(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** A WAV file around mono 16-bit little-endian PCM. */
export function encodeWav(pcm: Uint8Array, sampleRate: number): Uint8Array {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.byteLength, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.byteLength, 40);
  return Buffer.concat([header, pcm]);
}

/** `m:ss.s`, or `h:mm:ss.s` past an hour. */
export function formatTimestamp(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  const hours = Math.floor(tenths / 36_000);
  const minutes = Math.floor((tenths % 36_000) / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
}

/** Writes the decoded media and returns the manifest's path and hash. */
export async function storeDecodedVideo(
  cacheDirectory: string,
  source: string,
  decoded: VideoDecodeResult,
  now: () => number = Date.now,
): Promise<{ manifestPath: string; sha256: string; manifest: VideoManifest }> {
  await pruneVideoCache(cacheDirectory, now);
  const directory = path.join(cacheDirectory, randomUUID());
  await mkdir(directory, { recursive: true });
  const frames: VideoManifest["frames"] = [];
  for (const [index, frame] of decoded.frames.entries()) {
    const bytes = Buffer.from(frame.jpegBase64, "base64");
    const file = `frame-${String(index).padStart(3, "0")}.jpg`;
    await writeFile(path.join(directory, file), bytes);
    frames.push({
      timestampSeconds: frame.timestampSeconds,
      file,
      sha256: sha256Hex(bytes),
    });
  }
  let audio: VideoManifest["audio"];
  if (decoded.audio) {
    const wav = encodeWav(
      Buffer.from(decoded.audio.pcm16Base64, "base64"),
      decoded.audio.sampleRate,
    );
    await writeFile(path.join(directory, "audio.wav"), wav);
    audio = {
      file: "audio.wav",
      sha256: sha256Hex(wav),
      bytes: wav.byteLength,
      startSeconds: decoded.audio.startSeconds,
      endSeconds: decoded.audio.endSeconds,
    };
  }
  const manifest: VideoManifest = {
    source,
    durationSeconds: decoded.durationSeconds,
    width: decoded.width,
    height: decoded.height,
    startSeconds: decoded.startSeconds,
    endSeconds: decoded.endSeconds,
    frames,
    ...(audio ? { audio } : {}),
  };
  const json = JSON.stringify(manifest);
  const manifestPath = path.join(directory, "manifest.json");
  await writeFile(manifestPath, json);
  return { manifestPath, sha256: sha256Hex(json), manifest };
}

/** Reads a manifest back, or undefined when it is gone or was changed. */
export async function loadVideoManifest(
  manifestPath: string,
  expectedSha256: string,
): Promise<VideoManifest | undefined> {
  try {
    const json = await readFile(manifestPath, "utf8");
    if (sha256Hex(json) !== expectedSha256) return undefined;
    return JSON.parse(json) as VideoManifest;
  } catch {
    return undefined;
  }
}

/** Reads one stored file, or undefined when it is gone or was changed. */
export async function readVideoFile(
  manifestPath: string,
  file: string,
  expectedSha256: string,
): Promise<Uint8Array | undefined> {
  try {
    const bytes = await readFile(path.join(path.dirname(manifestPath), file));
    return sha256Hex(bytes) === expectedSha256 ? bytes : undefined;
  } catch {
    return undefined;
  }
}

export async function pruneVideoCache(
  cacheDirectory: string,
  now: () => number,
) {
  let entries: string[];
  try {
    entries = await readdir(cacheDirectory);
  } catch {
    return;
  }
  await Promise.all(
    entries.map(async (entry) => {
      const directory = path.join(cacheDirectory, entry);
      try {
        const info = await stat(directory);
        if (info.isDirectory() && now() - info.mtimeMs > VIDEO_CACHE_TTL_MS) {
          await rm(directory, { recursive: true, force: true });
        }
      } catch {
        // Another session may be pruning the same entry.
      }
    }),
  );
}
