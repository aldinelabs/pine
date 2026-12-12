/**
 * Turning a video into what a model without native video can read: sampled
 * frames and the soundtrack. The desktop decodes with Chromium's own media
 * stack in a hidden view (main/desktop/videoDecoder.ts); the agent asks for
 * it through a host request and sends the result with `read_media`.
 */

/** What the agent asks the host to decode. */
export interface VideoDecodeRequest {
  /** Absolute path the agent already checked against the folder policy. */
  path: string;
  startSeconds: number;
  /** Exclusive; undefined for the end of the video. */
  endSeconds?: number;
}

/** What the host returns: JPEG frames and mono 16-bit PCM, base64-encoded. */
export interface VideoDecodeResult {
  durationSeconds: number;
  width: number;
  height: number;
  /** The range actually decoded, clamped to the video. */
  startSeconds: number;
  endSeconds: number;
  frames: { timestampSeconds: number; jpegBase64: string }[];
  /** Absent when the video is silent or its audio cannot be decoded. */
  audio?: {
    startSeconds: number;
    endSeconds: number;
    sampleRate: number;
    pcm16Base64: string;
  };
}

/** Frames per `read_media` call; a narrower range gives denser frames. */
export const VIDEO_MAX_FRAMES = 32;
export const VIDEO_MAX_FRAMES_PER_SECOND = 1;
export const VIDEO_MAX_FRAME_SIDE = 768;
export const VIDEO_JPEG_QUALITY = 0.8;
/** The Responses API's limit for one recording. */
export const VIDEO_MAX_AUDIO_SECONDS = 20 * 60;
/** Speech-grade mono keeps 20 minutes under 40 MiB. */
export const VIDEO_AUDIO_SAMPLE_RATE = 16_000;
/** How long one decode may take before Pine gives up. */
export const VIDEO_DECODE_TIMEOUT_MS = 3 * 60_000;
