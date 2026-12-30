import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import {
  nativeMediaSupport,
  type NativeMediaSupport,
} from "../backports/catalog";
import type {
  VideoDecodeRequest,
  VideoDecodeResult,
} from "../../shared/videoDecode";
import {
  NATIVE_MEDIA_MARKER_PREFIX,
  nativeMediaKind,
  READ_MEDIA_TOOL_NAME,
  type NativeMediaKind,
} from "../../shared/nativeMedia";
import {
  formatTimestamp,
  loadVideoManifest,
  readVideoFile,
  storeDecodedVideo,
} from "./native-video";
import { pineIdentityHeaders } from "../clientIdentity";
import { audioLeftOut, decodedAudio } from "./audio-room";
import { MAX_WHOLE_VIDEO_BYTES, storeWholeVideo } from "./whole-video";

/**
 * Native audio and video input for models whose API reads audio and images:
 * the OpenAI Responses API and Codex's Responses route. Octavo's models that
 * watch video get the file itself or the frames in a chat instead; see
 * chat-video.ts.
 *
 * Audio goes as an `input_audio` part. Video goes the way Codex sends it:
 * sampled frames as `input_image` parts plus the soundtrack as `input_audio`,
 * decoded on this computer (see shared/videoDecode.ts). The API's hosted
 * `video_read` tool is not used because it cannot be combined with function
 * tools, which every Pine request carries.
 *
 * pi-ai's messages only carry text and images, so `read_media` returns a
 * marker line and {@link transformNativeMediaPayload} turns it into the
 * provider's media parts just before the request is sent. The transcript
 * keeps the small marker, not the media, and each file is uploaded once.
 */

export { nativeMediaKind, READ_MEDIA_TOOL_NAME, type NativeMediaKind };

/** OpenAI's upload limit for one audio file. */
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
/** Chromium reads the whole file to decode its soundtrack, so videos are capped. */
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
/** Uploaded media expires on the provider after this long, and Pine uploads it again. */
export const UPLOAD_TTL_SECONDS = 30 * 24 * 60 * 60;

export interface NativeMediaMarker {
  kind: NativeMediaKind;
  path: string;
  mimeType: string;
  /** The file's hash; for video, the hash of the decoded media's manifest. */
  sha256: string;
  bytes: number;
  /**
   * Video only: the manifest of the frames and soundtrack Pine decoded.
   * Markers from 0.25.4 and 0.25.5 have none and are not sent.
   */
  manifest?: string;
  /** Video sent as the file itself: Pine's copy of it, instead of a manifest. */
  file?: string;
  /** Goes with `file`. */
  durationSeconds?: number;
}

export function encodeMarker(marker: NativeMediaMarker): string {
  return `${NATIVE_MEDIA_MARKER_PREFIX}${JSON.stringify(marker)}`;
}

/** Splits a `read_media` output into its text and the marker it carries. */
export function decodeMarker(
  output: string,
): { text: string; marker: NativeMediaMarker } | undefined {
  const lines = output.split("\n");
  const index = lines.findIndex((line) =>
    line.startsWith(NATIVE_MEDIA_MARKER_PREFIX),
  );
  if (index === -1) return undefined;
  try {
    const value = JSON.parse(
      lines[index].slice(NATIVE_MEDIA_MARKER_PREFIX.length),
    );
    if (
      (value.kind !== "audio" && value.kind !== "video") ||
      typeof value.path !== "string" ||
      typeof value.mimeType !== "string" ||
      typeof value.sha256 !== "string" ||
      typeof value.bytes !== "number" ||
      (value.manifest !== undefined && typeof value.manifest !== "string") ||
      (value.file !== undefined && typeof value.file !== "string") ||
      (value.durationSeconds !== undefined &&
        typeof value.durationSeconds !== "number")
    ) {
      return undefined;
    }
    lines.splice(index, 1);
    return { text: lines.join("\n").trimEnd(), marker: value };
  } catch {
    return undefined;
  }
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MiB`
    : `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}

const readMediaParams = Type.Object({
  path: Type.String({
    description:
      "Audio or video file to attach, relative to the working folder or absolute. Audio: .wav, .mp3, .m4a, .ogg, .oga. Video: .mp4, .m4v, .mov, .webm.",
  }),
  start_seconds: Type.Optional(
    Type.Number({
      minimum: 0,
      description:
        "Only for a video sent as frames: where the range starts, in seconds from the beginning. Defaults to 0.",
    }),
  ),
  end_seconds: Type.Optional(
    Type.Number({
      exclusiveMinimum: 0,
      description:
        "Only for a video sent as frames: where the range ends, in seconds from the beginning, exclusive. Defaults to the end of the video.",
    }),
  ),
});

export interface ReadMediaToolOptions {
  cwd: string;
  /** Applies the session's folder policy and returns the path to read. */
  authorizeRead(targetPath: string): Promise<string>;
  /** Decodes a video on this computer; absent where Pine cannot (the headless server). */
  decodeVideo?(
    request: VideoDecodeRequest,
    signal?: AbortSignal,
  ): Promise<VideoDecodeResult>;
  /** Where decoded frames and soundtracks are kept. */
  videoCacheDirectory: string;
  /**
   * Compacts the conversation once this run ends and resumes it, when it has
   * no room for this recording. Says whether it will.
   */
  compactForAudio?: (
    marker: NativeMediaMarker,
    media: NativeMediaSupport,
  ) => Promise<boolean>;
}

/** The `read_media` tool; Pine only activates it for models with native media. */
export function createReadMediaTool(options: ReadMediaToolOptions) {
  return defineTool({
    name: READ_MEDIA_TOOL_NAME,
    label: "Read Media",
    description:
      "Attach an audio or video file so you can hear it or see it yourself instead of relying on a transcript or description. What is sent depends on the current model, and the result says what it was. Audio goes whole to models that hear audio, up to 20 minutes and 100 MiB; some of them take only 14 MB, and some hold 64 MiB of decoded audio in the whole conversation, about 35 minutes at 16 kHz mono, so Pine compacts the conversation when another one does not fit. A video goes to some models as the file itself, up to 14 MB and 500 seconds. All videos in the conversation share those 500 seconds and a 20 MB request, and the oldest are left out first, so attach a copy cut to the part you need or scaled down when the original is long or large. To other models, Pine sends frames spread evenly over the range, at most one per second and 32 per call, each with its timestamp, and to those that hear audio also the range's soundtrack, up to 20 minutes; to look at a moment more closely, call it again with start_seconds and end_seconds around that moment. The media is sent to the model provider with your next request and stays in the conversation, so later turns can refer to it without attaching it again. Use it when the user shares or points to a recording or clip and the answer depends on what it sounds or looks like. For images, use read.",
    parameters: readMediaParams,
    prepareArguments: (args) => args as Static<typeof readMediaParams>,
    execute: async (_toolCallId, params, signal, _onUpdate, ctx) => {
      const media = nativeMediaSupport(ctx.model);
      const requested = path.resolve(options.cwd, params.path.trim());
      const type = nativeMediaKind(requested);
      if (!type) {
        throw new Error(
          `read_media takes audio (.wav, .mp3, .m4a, .ogg, .oga) or video (.mp4, .m4v, .mov, .webm). For images use read; convert other formats first.`,
        );
      }
      if (
        type.kind === "audio" &&
        (params.start_seconds !== undefined || params.end_seconds !== undefined)
      ) {
        throw new Error(
          "start_seconds and end_seconds apply to video only; audio is sent whole. Trim the recording first if you need part of it.",
        );
      }
      if (
        params.start_seconds !== undefined &&
        params.end_seconds !== undefined &&
        params.end_seconds <= params.start_seconds
      ) {
        throw new Error("end_seconds must be greater than start_seconds.");
      }
      if (type.kind === "audio" && media && !media.audio) {
        throw new Error(
          "The current model cannot listen to audio. Work from a transcript instead.",
        );
      }
      const target = await options.authorizeRead(requested);
      const info = await stat(target);
      if (!info.isFile()) throw new Error(`${params.path} is not a file.`);
      if (info.size === 0) throw new Error(`${params.path} is empty.`);
      const limit =
        type.kind === "video"
          ? MAX_VIDEO_BYTES
          : ctx.model?.api === "openai-completions"
            ? MAX_WHOLE_VIDEO_BYTES
            : MAX_AUDIO_BYTES;
      if (info.size > limit) {
        throw new Error(
          `${params.path} is ${formatBytes(info.size)}; the ${type.kind} limit is ${formatBytes(limit)}. Trim or compress it first.`,
        );
      }
      if (type.kind === "video" && media?.videoFile) {
        return attachWholeVideo(
          options,
          target,
          type.mimeType,
          info.size,
          params,
        );
      }
      if (type.kind === "video") {
        return attachVideo(
          options,
          target,
          type.mimeType,
          info.size,
          params,
          media,
          signal,
        );
      }
      const bytes = await readFile(target);
      if (media?.audioLimit)
        await checkAudioLimit(params.path, bytes, media.audioLimit);
      const marker: NativeMediaMarker = {
        kind: "audio",
        path: target,
        mimeType: type.mimeType,
        sha256: sha256(bytes),
        bytes: bytes.byteLength,
      };
      if (media && (await options.compactForAudio?.(marker, media)))
        return waitingForRoom(target, marker);
      return {
        content: [
          {
            type: "text" as const,
            text: `Attached ${path.basename(target)} (audio, ${formatBytes(bytes.byteLength)}). It follows this result for you to listen to.\n${encodeMarker(marker)}`,
          },
        ],
        details: {
          kind: "audio",
          path: target,
          bytes: bytes.byteLength,
        },
      };
    },
  });
}

function waitingForRoom(target: string, { kind, bytes }: NativeMediaMarker) {
  return {
    content: [
      {
        type: "text" as const,
        text: `${path.basename(target)} is not attached yet, because the conversation has no room for more audio. Pine compacts the conversation once you end this turn and resumes it by itself; end the turn now without further tool calls, and attach the file then.`,
      },
    ],
    details: { kind, path: target, bytes },
    terminate: true,
  };
}

/** Said now, as the provider would refuse the whole request later. */
async function checkAudioLimit(
  name: string,
  bytes: Uint8Array,
  limit: NonNullable<NativeMediaSupport["audioLimit"]>,
) {
  const decoded = await decodedAudio(bytes);
  if (!decoded) return;
  if (decoded.seconds > limit.seconds) {
    throw new Error(
      `${name} is ${formatTimestamp(decoded.seconds)} long; the current model takes recordings of up to ${limit.seconds / 60} minutes. Cut it into shorter files first.`,
    );
  }
  if (decoded.bytes > limit.decodedBytes) {
    throw new Error(
      `${name} is ${formatBytes(decoded.bytes)} once decoded; the current model takes ${formatBytes(limit.decodedBytes)}. Convert it to 16 kHz mono or cut it into shorter files first.`,
    );
  }
}

async function attachWholeVideo(
  options: ReadMediaToolOptions,
  target: string,
  mimeType: string,
  size: number,
  params: Static<typeof readMediaParams>,
) {
  if (params.start_seconds || params.end_seconds !== undefined) {
    throw new Error(
      "The current model takes the video file as it is, so start_seconds and end_seconds do not apply. Attach the whole file without them, or cut the part you need into its own file with a video tool on this computer and attach that.",
    );
  }
  const video = await storeWholeVideo(
    options.videoCacheDirectory,
    target,
    size,
  );
  const marker: NativeMediaMarker = {
    kind: "video",
    path: target,
    mimeType,
    ...video,
  };
  return {
    content: [
      {
        type: "text" as const,
        text: `Attached ${path.basename(target)} (video, ${formatTimestamp(video.durationSeconds)} long, ${formatBytes(video.bytes)}). The video file follows this result. Its sound may not reach you, so use a transcript when the answer depends on what is said.\n${encodeMarker(marker)}`,
      },
    ],
    details: {
      kind: "video",
      path: target,
      bytes: video.bytes,
      durationSeconds: video.durationSeconds,
    },
  };
}

async function attachVideo(
  options: ReadMediaToolOptions,
  target: string,
  mimeType: string,
  bytes: number,
  params: Static<typeof readMediaParams>,
  media: NativeMediaSupport | undefined,
  signal?: AbortSignal,
) {
  if (!options.decodeVideo) {
    throw new Error(
      "Video can only be read in the Pine desktop app. Work from the file name and any transcript instead.",
    );
  }
  const decoded = await options.decodeVideo(
    {
      path: target,
      startSeconds: params.start_seconds ?? 0,
      ...(params.end_seconds === undefined
        ? {}
        : { endSeconds: params.end_seconds }),
    },
    signal,
  );
  if (decoded.frames.length === 0) {
    throw new Error(`No frames could be read from ${path.basename(target)}.`);
  }
  const stored = await storeDecodedVideo(
    options.videoCacheDirectory,
    target,
    decoded,
  );
  const marker: NativeMediaMarker = {
    kind: "video",
    path: target,
    mimeType,
    sha256: stored.sha256,
    bytes,
    manifest: stored.manifestPath,
  };
  if (media && (await options.compactForAudio?.(marker, media)))
    return waitingForRoom(target, marker);
  const range = `${formatTimestamp(decoded.startSeconds)} to ${formatTimestamp(decoded.endSeconds)}`;
  const soundtrack = !decoded.audio
    ? "; it has no soundtrack Pine could decode"
    : media?.audio === false
      ? ". The current model cannot hear the soundtrack, so use a transcript when the answer depends on what is said"
      : decoded.audio.endSeconds < decoded.endSeconds - 0.05
        ? `, with the soundtrack from ${formatTimestamp(decoded.audio.startSeconds)} to ${formatTimestamp(decoded.audio.endSeconds)}`
        : ", with its soundtrack";
  return {
    content: [
      {
        type: "text" as const,
        text: `Attached ${path.basename(target)} (video, ${formatTimestamp(decoded.durationSeconds)} long, ${decoded.width}×${decoded.height}). ${decoded.frames.length} frames from ${range} follow this result${soundtrack}.\n${encodeMarker(marker)}`,
      },
    ],
    details: {
      kind: "video",
      path: target,
      bytes,
      frames: decoded.frames.length,
      startSeconds: decoded.startSeconds,
      endSeconds: decoded.endSeconds,
      audio: decoded.audio !== undefined,
    },
  };
}

/** Uploads media to the provider's Files API once per file and endpoint. */
export class NativeMediaUploads {
  private cache: Record<string, { fileId: string; expiresAt: number }> | null =
    null;

  constructor(
    private readonly cachePath: string,
    private readonly fetchImpl: typeof globalThis.fetch = globalThis.fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private async load() {
    if (this.cache) return this.cache;
    try {
      const parsed = JSON.parse(await readFile(this.cachePath, "utf8"));
      this.cache = typeof parsed === "object" && parsed ? parsed : {};
    } catch {
      this.cache = {};
    }
    return this.cache!;
  }

  private async save() {
    await mkdir(path.dirname(this.cachePath), { recursive: true });
    const temporary = `${this.cachePath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(this.cache, null, 2));
    await rename(temporary, this.cachePath);
  }

  async fileId(input: {
    baseUrl: string;
    apiKey: string;
    headers?: Record<string, string>;
    marker: NativeMediaMarker;
    bytes: Uint8Array;
    signal?: AbortSignal;
  }): Promise<string> {
    const cache = await this.load();
    const key = `${input.baseUrl.replace(/\/+$/u, "")}|${input.marker.sha256}`;
    const cached = cache[key];
    // A day of margin, so a long conversation never cites an expired file.
    if (cached && cached.expiresAt - 24 * 60 * 60 * 1000 > this.now()) {
      return cached.fileId;
    }
    const form = new FormData();
    form.append("purpose", "user_data");
    form.append("expires_after[anchor]", "created_at");
    form.append("expires_after[seconds]", String(UPLOAD_TTL_SECONDS));
    form.append(
      "file",
      new Blob([new Uint8Array(input.bytes)], { type: input.marker.mimeType }),
      path.basename(input.marker.path),
    );
    const response = await this.fetchImpl(
      `${input.baseUrl.replace(/\/+$/u, "")}/files`,
      {
        method: "POST",
        headers: {
          ...pineIdentityHeaders(input),
          ...input.headers,
          Authorization: `Bearer ${input.apiKey}`,
        },
        body: form,
        ...(input.signal ? { signal: input.signal } : {}),
      },
    );
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 500);
      throw new Error(
        `Uploading ${path.basename(input.marker.path)} failed (HTTP ${response.status}). ${detail}`.trim(),
      );
    }
    const body = (await response.json()) as { id?: unknown };
    if (typeof body.id !== "string") {
      throw new Error("The Files API returned no file id.");
    }
    cache[key] = {
      fileId: body.id,
      expiresAt: this.now() + UPLOAD_TTL_SECONDS * 1000,
    };
    await this.save();
    return body.id;
  }
}

export interface NativeMediaTransformOptions {
  media: NativeMediaSupport;
  readFile: (filePath: string) => Promise<Uint8Array>;
  /**
   * Provider file id for this audio; the transform falls back to inline audio
   * when it fails. Leave it out for a provider without a Files API: audio is
   * then sent inline.
   */
  uploadFileId?(marker: NativeMediaMarker, bytes: Uint8Array): Promise<string>;
  /** Goes to the model instead of the audio, which there is no room for. */
  audioNote?: string;
}

export const AUDIO_NOT_HEARD =
  "The current model cannot listen to audio, so this file was not sent.";
const VIDEO_NOT_SEEN =
  "The current model cannot see video, so this file was not sent.";

/**
 * The conversation for a model without native media: each marker, which would
 * mean nothing to it, becomes a note. Returns undefined when there is none.
 */
export function withoutNativeMedia<T extends { role: string }>(
  messages: readonly T[],
): T[] | undefined {
  let changed = false;
  const result = messages.map((message) => {
    const { toolName, content } = message as {
      toolName?: unknown;
      content?: unknown;
    };
    if (
      message.role !== "toolResult" ||
      toolName !== READ_MEDIA_TOOL_NAME ||
      !Array.isArray(content)
    )
      return message;
    return {
      ...message,
      content: content.map((part: unknown) => {
        if (!isRecord(part) || typeof part.text !== "string") return part;
        const decoded = decodeMarker(part.text);
        if (!decoded) return part;
        changed = true;
        const note =
          decoded.marker.kind === "audio" ? AUDIO_NOT_HEARD : VIDEO_NOT_SEEN;
        return { ...part, text: `${decoded.text}\n${note}` };
      }),
    };
  });
  return changed ? result : undefined;
}

/** Inline audio data URLs are capped at 50 MiB including base64 overhead. */
const MAX_INLINE_AUDIO_BYTES = 36 * 1024 * 1024;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Rewrites a Responses API payload: every `read_media` output with a marker
 * is followed by a user item that carries the media itself, audio as one
 * part and video as timestamped frames plus its soundtrack. Returns
 * undefined when nothing changed.
 */
export async function transformNativeMediaPayload(
  payload: unknown,
  options: NativeMediaTransformOptions,
): Promise<unknown> {
  if (!isRecord(payload) || !Array.isArray(payload.input)) return undefined;
  const mediaCalls = new Set<string>();
  for (const item of payload.input) {
    if (
      isRecord(item) &&
      item.type === "function_call" &&
      item.name === READ_MEDIA_TOOL_NAME &&
      typeof item.call_id === "string"
    ) {
      mediaCalls.add(item.call_id);
    }
  }

  const attached = new Map<
    unknown,
    NonNullable<ReturnType<typeof decodeMarker>>
  >();
  for (const item of payload.input) {
    if (
      !isRecord(item) ||
      item.type !== "function_call_output" ||
      typeof item.call_id !== "string" ||
      !mediaCalls.has(item.call_id) ||
      typeof item.output !== "string"
    )
      continue;
    const decoded = decodeMarker(item.output);
    if (decoded) attached.set(item, decoded);
  }
  if (attached.size === 0) return undefined;
  const leftOut = await audioLeftOut(
    [...attached.values()].map(({ marker }) => marker),
    options.media,
    options.readFile,
  );

  const input: unknown[] = [];
  for (const item of payload.input as JsonRecord[]) {
    const decoded = attached.get(item);
    if (!decoded) {
      input.push(item);
      continue;
    }
    const audioNote = leftOut.get(decoded.marker);
    const sending = { ...options, ...(audioNote ? { audioNote } : {}) };
    const parts =
      decoded.marker.kind === "video"
        ? await videoParts(decoded.marker, sending)
        : await mediaPart(decoded.marker, sending);
    if (typeof parts === "string") {
      input.push({ ...item, output: `${decoded.text}\n${parts}` });
      continue;
    }
    input.push({ ...item, output: decoded.text });
    input.push({
      role: "user",
      content: [
        {
          type: "input_text",
          text:
            decoded.marker.kind === "video"
              ? `Video attached by ${READ_MEDIA_TOOL_NAME} (${path.basename(decoded.marker.path)}). Each frame follows its timestamp:`
              : `Media attached by ${READ_MEDIA_TOOL_NAME} (${path.basename(decoded.marker.path)}):`,
        },
        ...(Array.isArray(parts) ? parts : [parts]),
      ],
    });
  }

  return { ...payload, input };
}

/**
 * The frames and soundtrack Pine decoded for a video marker, rebuilt from the
 * stored files so every request carries identical parts, or a note for the
 * model when they cannot be sent.
 */
export async function videoParts(
  marker: NativeMediaMarker,
  options: NativeMediaTransformOptions,
): Promise<JsonRecord[] | string> {
  const again = "Call read_media again to attach it.";
  if (marker.file) {
    return `This video was attached as a file for another model, so it was not sent. ${again}`;
  }
  if (!marker.manifest) {
    return `This video was attached by an earlier version of Pine, which could not send it. ${again}`;
  }
  if (!options.media.video) {
    return VIDEO_NOT_SEEN;
  }
  const manifest = await loadVideoManifest(marker.manifest, marker.sha256);
  if (!manifest) {
    return `The frames Pine took from this video are no longer available, so they were not sent. ${again}`;
  }
  const parts: JsonRecord[] = [];
  for (const frame of manifest.frames) {
    const bytes = await readVideoFile(
      marker.manifest,
      frame.file,
      frame.sha256,
    );
    if (!bytes) {
      return `The frames Pine took from this video are no longer available, so they were not sent. ${again}`;
    }
    parts.push(
      { type: "input_text", text: formatTimestamp(frame.timestampSeconds) },
      {
        type: "input_image",
        image_url: `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`,
      },
    );
  }
  if (manifest.audio) {
    const soundtrack = await mediaPart(
      {
        kind: "audio",
        path: path.join(path.dirname(marker.manifest), manifest.audio.file),
        mimeType: "audio/wav",
        sha256: manifest.audio.sha256,
        bytes: manifest.audio.bytes,
      },
      options,
    );
    const label = `Soundtrack from ${formatTimestamp(manifest.audio.startSeconds)} to ${formatTimestamp(manifest.audio.endSeconds)}`;
    parts.push(
      typeof soundtrack === "string"
        ? { type: "input_text", text: `${label}: ${soundtrack}` }
        : { type: "input_text", text: `${label}:` },
      ...(typeof soundtrack === "string" ? [] : [soundtrack]),
    );
  }
  return parts;
}

/** The media part for a marker, or a note for the model when it cannot be sent. */
export async function mediaPart(
  marker: NativeMediaMarker,
  options: NativeMediaTransformOptions,
): Promise<JsonRecord | string> {
  if (!options.media.audio) {
    return AUDIO_NOT_HEARD;
  }
  if (options.audioNote) return options.audioNote;
  let bytes: Uint8Array;
  try {
    bytes = await options.readFile(marker.path);
  } catch {
    return "The file is no longer available, so it was not sent. Ask the user for it if you still need it.";
  }
  if (sha256(bytes) !== marker.sha256) {
    return "The file changed after it was attached, so it was not sent. Call read_media again to attach the current version.";
  }
  if (!options.uploadFileId) {
    if (bytes.byteLength <= MAX_INLINE_AUDIO_BYTES) {
      return inlineAudio(marker, bytes);
    }
    return `The file is ${formatBytes(bytes.byteLength)}; this provider takes audio up to ${formatBytes(MAX_INLINE_AUDIO_BYTES)}, so it was not sent. Trim or compress it, then call read_media again.`;
  }
  try {
    const fileId = await options.uploadFileId(marker, bytes);
    return { type: "input_audio", file_id: fileId };
  } catch (error) {
    if (bytes.byteLength <= MAX_INLINE_AUDIO_BYTES) {
      return inlineAudio(marker, bytes);
    }
    const reason = error instanceof Error ? error.message : String(error);
    return `The file could not be sent: ${reason}`;
  }
}

function inlineAudio(marker: NativeMediaMarker, bytes: Uint8Array): JsonRecord {
  return {
    type: "input_audio",
    audio_url: `data:${marker.mimeType};base64,${Buffer.from(bytes).toString("base64")}`,
  };
}
