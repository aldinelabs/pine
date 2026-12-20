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
  /** Aborting `signal` ends the job and lets the next one start. */
  decode(
    request: VideoDecodeRequest,
    signal?: AbortSignal,
  ): Promise<VideoDecodeResult>;
} {
  const files = new Map<string, string>();
  // Electron destroys a view's page once the view is garbage-collected, and a
  // script still running in it then never settles. A local variable is not
  // enough: bundling inlines it away, so running views are held here.
  const views = new Set<WebContentsView>();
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
    signal?: AbortSignal,
  ): Promise<VideoDecodeResult> => {
    // Stopped while it waited for its turn.
    if (signal?.aborted) throw new Error("aborted");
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
    views.add(view);
    const contents = view.webContents;
    contents.setAudioMuted(true);
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", (event) => event.preventDefault());
    let timer: NodeJS.Timeout | undefined;
    let onAbort: (() => void) | undefined;
    // Covers the whole job, loading the page included: without it one stuck
    // page would hold up every later video.
    const failed = new Promise<never>((_resolve, reject) => {
      const lost = () =>
        reject(new Error("The video decoder stopped unexpectedly."));
      contents.on("destroyed", lost);
      contents.on("render-process-gone", lost);
      onAbort = () => reject(new Error("aborted"));
      signal?.addEventListener("abort", onAbort, { once: true });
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
    const decodeInPage = async (): Promise<VideoDecodeResult> => {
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
      const outcome = (await contents.executeJavaScript(
        `(${decodeVideoInPage.toString()})(${JSON.stringify(args)}).then(` +
          `(result) => ({ ok: true, result }),` +
          `(error) => ({ ok: false, error: String((error && error.message) || error) }))`,
      )) as
        { ok: true; result: VideoDecodeResult } | { ok: false; error: string };
      if (!outcome.ok) throw new Error(outcome.error);
      return outcome.result;
    };
    try {
      return await Promise.race([decodeInPage(), failed]);
    } finally {
      if (timer) clearTimeout(timer);
      if (onAbort) signal?.removeEventListener("abort", onAbort);
      files.delete(token);
      views.delete(view);
      if (!contents.isDestroyed()) contents.close();
    }
  };

  return {
    decode(request, signal) {
      const job = queue.then(() => run(request, signal));
      queue = job.catch(() => undefined);
      return job;
    },
  };
}
