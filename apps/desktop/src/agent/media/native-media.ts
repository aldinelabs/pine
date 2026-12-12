import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import type { NativeMediaSupport } from "../backports/catalog";

/**
 * Native audio and video input for models whose API reads them (the OpenAI
 * Responses API's `input_audio` part and `video_read` tool, and Codex's
 * Responses route for inline audio).
 *
 * pi-ai's messages only carry text and images, so `read_media` returns a
 * marker line and {@link transformNativeMediaPayload} turns it into the
 * provider's media parts just before the request is sent. The transcript
 * keeps the small marker, not the media, and each file is uploaded once.
 */

export const READ_MEDIA_TOOL_NAME = "read_media";

export type NativeMediaKind = "audio" | "video";

const AUDIO_MIME_TYPES: Record<string, string> = {
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

const VIDEO_MIME_TYPES: Record<string, string> = {
  m4v: "video/mp4",
  mov: "video/quicktime",
  mp4: "video/mp4",
  webm: "video/webm",
};

/** OpenAI's upload limit for one audio file. */
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
/** OpenAI's Files API limit for one file. */
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
/** Uploaded media expires on the provider after this long, and Pine uploads it again. */
export const UPLOAD_TTL_SECONDS = 30 * 24 * 60 * 60;

const MARKER_PREFIX = "pine-native-media ";

export interface NativeMediaMarker {
  kind: NativeMediaKind;
  path: string;
  mimeType: string;
  sha256: string;
  bytes: number;
}

export function nativeMediaKind(
  filePath: string,
): { kind: NativeMediaKind; mimeType: string } | undefined {
  const extension = path.extname(filePath).slice(1).toLowerCase();
  const audio = AUDIO_MIME_TYPES[extension];
  if (audio) return { kind: "audio", mimeType: audio };
  const video = VIDEO_MIME_TYPES[extension];
  if (video) return { kind: "video", mimeType: video };
  return undefined;
}

export function encodeMarker(marker: NativeMediaMarker): string {
  return `${MARKER_PREFIX}${JSON.stringify(marker)}`;
}

/** Splits a `read_media` output into its text and the marker it carries. */
export function decodeMarker(
  output: string,
): { text: string; marker: NativeMediaMarker } | undefined {
  const lines = output.split("\n");
  const index = lines.findIndex((line) => line.startsWith(MARKER_PREFIX));
  if (index === -1) return undefined;
  try {
    const value = JSON.parse(lines[index].slice(MARKER_PREFIX.length));
    if (
      (value.kind !== "audio" && value.kind !== "video") ||
      typeof value.path !== "string" ||
      typeof value.mimeType !== "string" ||
      typeof value.sha256 !== "string" ||
      typeof value.bytes !== "number"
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
});

export interface ReadMediaToolOptions {
  cwd: string;
  /** Applies the session's folder policy and returns the path to read. */
  authorizeRead(targetPath: string): Promise<string>;
}

/** The `read_media` tool; Pine only activates it for models with native media. */
export function createReadMediaTool(options: ReadMediaToolOptions) {
  return defineTool({
    name: READ_MEDIA_TOOL_NAME,
    label: "Read Media",
    description:
      "Attach an audio or video file so you can listen to it or watch it yourself, with its sound, instead of relying on a transcript or description. The file is sent to the model provider with your next request and stays in the conversation, so later turns can refer to it without attaching it again. Use it when the user shares or points to a recording or clip and the answer depends on what it sounds or looks like. Audio up to 20 minutes and 100 MiB; video up to 512 MiB. For images, use read.",
    parameters: readMediaParams,
    prepareArguments: (args) => args as Static<typeof readMediaParams>,
    execute: async (_toolCallId, params) => {
      const requested = path.resolve(options.cwd, params.path.trim());
      const type = nativeMediaKind(requested);
      if (!type) {
        throw new Error(
          `read_media takes audio (.wav, .mp3, .m4a, .ogg, .oga) or video (.mp4, .m4v, .mov, .webm). For images use read; convert other formats first.`,
        );
      }
      const target = await options.authorizeRead(requested);
      const info = await stat(target);
      if (!info.isFile()) throw new Error(`${params.path} is not a file.`);
      const limit = type.kind === "audio" ? MAX_AUDIO_BYTES : MAX_VIDEO_BYTES;
      if (info.size === 0) throw new Error(`${params.path} is empty.`);
      if (info.size > limit) {
        throw new Error(
          `${params.path} is ${formatBytes(info.size)}; the ${type.kind} limit is ${formatBytes(limit)}. Trim or compress it first.`,
        );
      }
      const bytes = await readFile(target);
      const marker: NativeMediaMarker = {
        kind: type.kind,
        path: target,
        mimeType: type.mimeType,
        sha256: sha256(bytes),
        bytes: bytes.byteLength,
      };
      const verb = type.kind === "audio" ? "listen to" : "watch";
      return {
        content: [
          {
            type: "text" as const,
            text: `Attached ${path.basename(target)} (${type.kind}, ${formatBytes(bytes.byteLength)}). It follows this result for you to ${verb}.\n${encodeMarker(marker)}`,
          },
        ],
        details: {
          kind: type.kind,
          path: target,
          bytes: bytes.byteLength,
        },
      };
    },
  });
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
  readFile(filePath: string): Promise<Uint8Array>;
  /**
   * Provider file id for this media; the transform falls back to inline audio
   * when it fails. Leave it out for a provider without a Files API: audio is
   * then sent inline and video, which needs a file id, is not sent.
   */
  uploadFileId?(marker: NativeMediaMarker, bytes: Uint8Array): Promise<string>;
}

/** Inline audio data URLs are capped at 50 MiB including base64 overhead. */
const MAX_INLINE_AUDIO_BYTES = 36 * 1024 * 1024;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Rewrites a Responses API payload: every `read_media` output with a marker
 * is followed by a user item that carries the media itself, and the request
 * declares the hosted `video_read` tool when the model reads video, on every
 * request so the cached prefix does not change when a video first appears.
 * Returns undefined when nothing changed.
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

  let changed = false;
  const input: unknown[] = [];
  for (const item of payload.input) {
    if (
      !isRecord(item) ||
      item.type !== "function_call_output" ||
      typeof item.call_id !== "string" ||
      !mediaCalls.has(item.call_id) ||
      typeof item.output !== "string"
    ) {
      input.push(item);
      continue;
    }
    const decoded = decodeMarker(item.output);
    if (!decoded) {
      input.push(item);
      continue;
    }
    changed = true;
    const part = await mediaPart(decoded.marker, options);
    if (typeof part === "string") {
      input.push({ ...item, output: `${decoded.text}\n${part}` });
      continue;
    }
    input.push({ ...item, output: decoded.text });
    input.push({
      role: "user",
      content: [
        {
          type: "input_text",
          text: `Media attached by ${READ_MEDIA_TOOL_NAME} (${path.basename(decoded.marker.path)}):`,
        },
        part,
      ],
    });
  }

  let tools = payload.tools;
  if (options.media.video) {
    const list = Array.isArray(tools) ? tools : [];
    if (!list.some((tool) => isRecord(tool) && tool.type === "video_read")) {
      tools = [...list, { type: "video_read", execution: "server" }];
      changed = true;
    }
  }
  if (!changed) return undefined;
  return { ...payload, input, ...(tools ? { tools } : {}) };
}

/** The media part for a marker, or a note for the model when it cannot be sent. */
async function mediaPart(
  marker: NativeMediaMarker,
  options: NativeMediaTransformOptions,
): Promise<JsonRecord | string> {
  if (!options.media[marker.kind]) {
    return `The current model cannot ${marker.kind === "audio" ? "listen to audio" : "watch video"}, so this file was not sent.`;
  }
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
    if (marker.kind === "audio" && bytes.byteLength <= MAX_INLINE_AUDIO_BYTES) {
      return inlineAudio(marker, bytes);
    }
    return marker.kind === "audio"
      ? `The file is ${formatBytes(bytes.byteLength)}; this provider takes audio up to ${formatBytes(MAX_INLINE_AUDIO_BYTES)}, so it was not sent. Trim or compress it, then call read_media again.`
      : "This provider cannot receive video files, so it was not sent.";
  }
  try {
    const fileId = await options.uploadFileId(marker, bytes);
    return marker.kind === "audio"
      ? { type: "input_audio", file_id: fileId }
      : { type: "input_video_reference", execution: "server", file_id: fileId };
  } catch (error) {
    if (marker.kind === "audio" && bytes.byteLength <= MAX_INLINE_AUDIO_BYTES) {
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
