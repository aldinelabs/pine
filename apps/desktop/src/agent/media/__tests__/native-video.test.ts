import { mkdir, mkdtemp, rm, stat, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  encodeWav,
  formatTimestamp,
  loadVideoManifest,
  readVideoFile,
  storeDecodedVideo,
  VIDEO_CACHE_TTL_MS,
} from "../native-video";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-native-video-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

describe("encodeWav", () => {
  it("writes a mono 16-bit PCM header", () => {
    const wav = Buffer.from(encodeWav(new Uint8Array([1, 0, 2, 0]), 16_000));
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.readUInt32LE(4)).toBe(40);
    expect(wav.toString("ascii", 8, 16)).toBe("WAVEfmt ");
    expect(wav.readUInt16LE(20)).toBe(1);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(16_000);
    expect(wav.readUInt32LE(28)).toBe(32_000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(4);
    expect([...wav.subarray(44)]).toEqual([1, 0, 2, 0]);
  });
});

describe("formatTimestamp", () => {
  it("shows minutes and tenths, and hours when there are any", () => {
    expect(formatTimestamp(0)).toBe("0:00.0");
    expect(formatTimestamp(61.54)).toBe("1:01.5");
    expect(formatTimestamp(3_725.25)).toBe("1:02:05.3");
  });
});

describe("storeDecodedVideo", () => {
  const decoded = {
    durationSeconds: 4,
    width: 640,
    height: 360,
    startSeconds: 0,
    endSeconds: 4,
    frames: [
      { timestampSeconds: 2, jpegBase64: Buffer.from("a").toString("base64") },
    ],
  };

  it("stores frames behind a hashed manifest", async () => {
    const stored = await storeDecodedVideo(root, "/videos/clip.mp4", decoded);
    const manifest = await loadVideoManifest(
      stored.manifestPath,
      stored.sha256,
    );
    expect(manifest).toEqual(stored.manifest);
    const [frame] = manifest!.frames;
    expect(
      Buffer.from(
        (await readVideoFile(stored.manifestPath, frame.file, frame.sha256))!,
      ).toString(),
    ).toBe("a");
    expect(await loadVideoManifest(stored.manifestPath, "0".repeat(64))).toBe(
      undefined,
    );
    await writeFile(
      path.join(path.dirname(stored.manifestPath), frame.file),
      "b",
    );
    expect(
      await readVideoFile(stored.manifestPath, frame.file, frame.sha256),
    ).toBeUndefined();
  });

  it("removes decoded media older than the cache lifetime", async () => {
    const old = path.join(root, "old-entry");
    await mkdir(old);
    const past = new Date(Date.now() - VIDEO_CACHE_TTL_MS - 60_000);
    await utimes(old, past, past);
    await storeDecodedVideo(root, "/videos/clip.mp4", decoded);
    await expect(stat(old)).rejects.toThrow();
  });
});
