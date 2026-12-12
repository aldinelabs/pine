/**
 * Runs inside Pine's hidden video decoding window (see videoDecoder.ts),
 * where Chromium's own media stack decodes the file. It is injected with
 * `executeJavaScript(`(${decodeVideoInPage})(args)`)`, so it must stay
 * self-contained: no imports and no references to anything outside it.
 */

export interface VideoDecodeArgs {
  /** Same-origin URL of the video in the decoding window. */
  url: string;
  startSeconds: number;
  /** Exclusive; undefined for the end of the video. */
  endSeconds?: number;
  maxFrames: number;
  maxFramesPerSecond: number;
  /** Longest side of a frame, in pixels. */
  maxFrameSide: number;
  jpegQuality: number;
  /** Longest stretch of the soundtrack to return. */
  maxAudioSeconds: number;
  audioSampleRate: number;
}

export interface VideoDecodePageResult {
  durationSeconds: number;
  width: number;
  height: number;
  startSeconds: number;
  endSeconds: number;
  frames: { timestampSeconds: number; jpegBase64: string }[];
  /** Mono 16-bit little-endian PCM of `[startSeconds, endSeconds)`. */
  audio?: {
    startSeconds: number;
    endSeconds: number;
    sampleRate: number;
    pcm16Base64: string;
  };
}

export async function decodeVideoInPage(
  args: VideoDecodeArgs,
): Promise<VideoDecodePageResult> {
  const toBase64 = (bytes: Uint8Array): string => {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  };
  const once = (target: EventTarget, name: string): Promise<void> =>
    new Promise((resolve, reject) => {
      const done = () => {
        target.removeEventListener(name, done);
        target.removeEventListener("error", failed);
        resolve();
      };
      const failed = () => {
        target.removeEventListener(name, done);
        target.removeEventListener("error", failed);
        reject(new Error("Chromium could not decode this video."));
      };
      target.addEventListener(name, done);
      target.addEventListener("error", failed);
    });

  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  const metadata = once(video, "loadedmetadata");
  video.src = args.url;
  await metadata;
  const duration = video.duration;
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("The video has no readable duration.");
  }
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error("The file has no video track Chromium can decode.");
  }
  const start = Math.min(Math.max(0, args.startSeconds), duration);
  const end = Math.min(args.endSeconds ?? duration, duration);
  if (!(end > start)) {
    throw new Error(
      `The range is empty: the video is ${duration.toFixed(2)} seconds long.`,
    );
  }

  const span = end - start;
  const count = Math.max(
    1,
    Math.min(args.maxFrames, Math.ceil(span * args.maxFramesPerSecond)),
  );
  const scale = Math.min(1, args.maxFrameSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D canvas is available.");

  const frames: VideoDecodePageResult["frames"] = [];
  for (let index = 0; index < count; index += 1) {
    // The middle of each equal slice, rounded to milliseconds.
    const timestamp =
      Math.round((start + ((index + 0.5) * span) / count) * 1000) / 1000;
    const seeked = once(video, "seeked");
    video.currentTime = timestamp;
    await seeked;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", args.jpegQuality),
    );
    if (!blob) throw new Error("A frame could not be encoded.");
    frames.push({
      timestampSeconds: timestamp,
      jpegBase64: toBase64(new Uint8Array(await blob.arrayBuffer())),
    });
  }
  video.removeAttribute("src");
  video.load();

  let audio: VideoDecodePageResult["audio"];
  try {
    const response = await fetch(args.url);
    const encoded = await response.arrayBuffer();
    // decodeAudioData resamples to the context's rate.
    const decoder = new OfflineAudioContext(1, 1, args.audioSampleRate);
    const buffer = await decoder.decodeAudioData(encoded);
    const audioEnd = Math.min(end, start + args.maxAudioSeconds);
    const first = Math.floor(start * buffer.sampleRate);
    const last = Math.min(
      buffer.length,
      Math.ceil(audioEnd * buffer.sampleRate),
    );
    if (last > first) {
      const pcm = new Int16Array(last - first);
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) =>
        buffer.getChannelData(c),
      );
      for (let index = 0; index < pcm.length; index += 1) {
        let sum = 0;
        for (const channel of channels) sum += channel[first + index] ?? 0;
        const sample = Math.max(-1, Math.min(1, sum / channels.length));
        pcm[index] = Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff);
      }
      audio = {
        startSeconds: first / buffer.sampleRate,
        endSeconds: last / buffer.sampleRate,
        sampleRate: buffer.sampleRate,
        pcm16Base64: toBase64(new Uint8Array(pcm.buffer)),
      };
    }
  } catch {
    // No audio track, or one Chromium cannot decode: frames only.
    audio = undefined;
  }

  return {
    durationSeconds: duration,
    width,
    height,
    startSeconds: start,
    endSeconds: end,
    frames,
    ...(audio ? { audio } : {}),
  };
}
