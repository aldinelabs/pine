import { randomUUID } from "node:crypto";
import path from "node:path";
import { session, WebContentsView } from "electron";
import {
  previewExtension,
  videoPreviewExtensions,
} from "../../shared/previewFormats";
import {
  VIDEO_AUDIO_SAMPLE_RATE,
  VIDEO_DECODE_TIMEOUT_MS,
  VIDEO_JPEG_QUALITY,
  VIDEO_MAX_AUDIO_SECONDS,
  VIDEO_MAX_FRAME_SIDE,
  VIDEO_MAX_FRAMES,
  VIDEO_MAX_FRAMES_PER_SECOND,
  type VideoDecodeRequest,
  type VideoDecodeResult,
} from "../../shared/videoDecode";
import { serveProjectMedia } from "../projectFilePreview";
import { decodeVideoInPage, type VideoDecodeArgs } from "./videoDecodePage";

/**
 * Registered as privileged in main.ts before the app is ready. Only the
 * decoding partition below handles it, so no app window can load it.
 */
export const VIDEO_DECODE_PROTOCOL = "pine-video-decode";
const PARTITION = "pine-video-decode";
const ORIGIN = `${VIDEO_DECODE_PROTOCOL}://decoder`;
const PAGE_HTML =
  "<!doctype html><meta charset=utf-8><title>Pine video decoder</title>";

/**
 * Decodes videos with Chromium's media stack, which already plays MP4 (H.264,
 * HEVC), MOV and WebM in Pine's previewer, so Pine ships no decoder of its
 * own. Each job gets a fresh sandboxed view with no preload and no Node, in
 * an in-memory session that serves only the one file being decoded. Jobs run
 * one at a time to bound memory.
 */
export function createVideoDecoder(): {
  decode(request: VideoDecodeRequest): Promise<VideoDecodeResult>;
} {
  const files = new Map<string, string>();
  let ready = false;
  let queue: Promise<unknown> = Promise.resolve();

  const ensureProtocol = () => {
    if (ready) return;
    ready = true;
    const decoderSession = session.fromPartition(PARTITION);
    decoderSession.setPermissionRequestHandler((_contents, _permission, done) =>
      done(false),
    );
    decoderSession.protocol.handle(VIDEO_DECODE_PROTOCOL, async (request) => {
      const url = new URL(request.url);
      if (url.host !== "decoder") return new Response(null, { status: 404 });
      if (url.pathname === "/") {
        return new Response(PAGE_HTML, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            // The page itself has no scripts (the decoder arrives through
            // executeJavaScript) and loads only the video from its origin.
            "Content-Security-Policy": "default-src 'self'; object-src 'none'",
          },
        });
      }
      const match = /^\/media\/([0-9a-f-]+)$/u.exec(url.pathname);
      const filePath = match ? files.get(match[1]) : undefined;
      if (!filePath) return new Response(null, { status: 404 });
      return serveProjectMedia(request, filePath);
    });
  };

  const run = async (
    request: VideoDecodeRequest,
  ): Promise<VideoDecodeResult> => {
    if (!path.isAbsolute(request.path)) {
      throw new Error("Pine decodes videos by absolute path only.");
    }
    if (!videoPreviewExtensions.has(previewExtension(request.path))) {
      throw new Error("Pine decodes MP4, M4V, MOV, WebM and OGV videos.");
    }
    ensureProtocol();
    const token = randomUUID();
    files.set(token, request.path);
    const view = new WebContentsView({
      webPreferences: {
        partition: PARTITION,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: false,
        autoplayPolicy: "no-user-gesture-required",
        spellcheck: false,
      },
    });
    const contents = view.webContents;
    contents.setAudioMuted(true);
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", (event) => event.preventDefault());
    let timer: NodeJS.Timeout | undefined;
    try {
      await contents.loadURL(`${ORIGIN}/`);
      const args: VideoDecodeArgs = {
        url: `${ORIGIN}/media/${token}`,
        startSeconds: request.startSeconds,
        ...(request.endSeconds === undefined
          ? {}
          : { endSeconds: request.endSeconds }),
        maxFrames: VIDEO_MAX_FRAMES,
        maxFramesPerSecond: VIDEO_MAX_FRAMES_PER_SECOND,
        maxFrameSide: VIDEO_MAX_FRAME_SIDE,
        jpegQuality: VIDEO_JPEG_QUALITY,
        maxAudioSeconds: VIDEO_MAX_AUDIO_SECONDS,
        audioSampleRate: VIDEO_AUDIO_SAMPLE_RATE,
      };
      // A rejection crossing executeJavaScript loses its message, so the
      // page settles with an outcome instead.
      const decoding = (
        contents.executeJavaScript(
          `(${decodeVideoInPage.toString()})(${JSON.stringify(args)}).then(` +
            `(result) => ({ ok: true, result }),` +
            `(error) => ({ ok: false, error: String((error && error.message) || error) }))`,
        ) as Promise<
          { ok: true; result: VideoDecodeResult } | { ok: false; error: string }
        >
      ).then((outcome) => {
        if (!outcome.ok) throw new Error(outcome.error);
        return outcome.result;
      });
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `Decoding took longer than ${VIDEO_DECODE_TIMEOUT_MS / 60_000} minutes.`,
              ),
            ),
          VIDEO_DECODE_TIMEOUT_MS,
        );
      });
      return await Promise.race([decoding, timeout]);
    } finally {
      if (timer) clearTimeout(timer);
      files.delete(token);
      if (!contents.isDestroyed()) contents.close();
    }
  };

  return {
    decode(request) {
      const job = queue.then(() => run(request));
      queue = job.catch(() => undefined);
      return job;
    },
  };
}
