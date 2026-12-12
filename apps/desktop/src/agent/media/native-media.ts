import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import type { NativeMediaSupport } from "../backports/catalog";

/**
 * Native audio input for models whose API reads it: the `input_audio` part
 * of the OpenAI Responses API and of Codex's Responses route.
 *
 * Video is not sent. The API's hosted `video_read` tool cannot be combined
 * with function tools, which every Pine request carries, and its client mode
 * would need Pine to answer the model's frame requests itself.
 *
 * pi-ai's messages only carry text and images, so `read_media` returns a
 * marker line and {@link transformNativeMediaPayload} turns it into the
 * provider's media parts just before the request is sent. The transcript
 * keeps the small marker, not the media, and each file is uploaded once.
 */

export const READ_MEDIA_TOOL_NAME = "read_media";

/** `video` only appears in markers written by earlier versions. */
export type NativeMediaKind = "audio" | "video";

const AUDIO_MIME_TYPES: Record<string, string> = {
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

/** OpenAI's upload limit for one audio file. */
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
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

/** MIME type of an audio file `read_media` takes, by extension. */
export function nativeAudioMimeType(filePath: string): string | undefined {
  return AUDIO_MIME_TYPES[path.extname(filePath).slice(1).toLowerCase()];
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
      "Audio file to attach, relative to the working folder or absolute: .wav, .mp3, .m4a, .ogg or .oga.",
  }),
});

export interface ReadMediaToolOptions {
  cwd: string;
  /** Applies the session's folder policy and returns the path to read. */
  authorizeRead(targetPath: string): Promise<string>;
}

/** The `read_media` tool; Pine only activates it for models with native audio. */
export function createReadMediaTool(options: ReadMediaToolOptions) {
  return defineTool({
    name: READ_MEDIA_TOOL_NAME,
    label: "Read Media",
    description:
      "Attach an audio file so you can listen to it yourself instead of relying on a transcript or description. The file is sent to the model provider with your next request and stays in the conversation, so later turns can refer to it without attaching it again. Use it when the user shares or points to a recording and the answer depends on what it sounds like. Audio up to 20 minutes and 100 MiB. For images, use read; you cannot watch video, so work from its file name and any transcript.",
    parameters: readMediaParams,
    prepareArguments: (args) => args as Static<typeof readMediaParams>,
    execute: async (_toolCallId, params) => {
      const requested = path.resolve(options.cwd, params.path.trim());
      const mimeType = nativeAudioMimeType(requested);
      if (!mimeType) {
        throw new Error(
          `read_media takes audio (.wav, .mp3, .m4a, .ogg, .oga). For images use read; convert other audio formats first.`,
        );
      }
      const target = await options.authorizeRead(requested);
      const info = await stat(target);
      if (!info.isFile()) throw new Error(`${params.path} is not a file.`);
      if (info.size === 0) throw new Error(`${params.path} is empty.`);
      if (info.size > MAX_AUDIO_BYTES) {
        throw new Error(
          `${params.path} is ${formatBytes(info.size)}; the audio limit is ${formatBytes(MAX_AUDIO_BYTES)}. Trim or compress it first.`,
        );
      }
      const bytes = await readFile(target);
      const marker: NativeMediaMarker = {
        kind: "audio",
        path: target,
        mimeType,
        sha256: sha256(bytes),
        bytes: bytes.byteLength,
      };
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
   * Provider file id for this audio; the transform falls back to inline audio
   * when it fails. Leave it out for a provider without a Files API: audio is
   * then sent inline.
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
 * is followed by a user item that carries the audio itself. Returns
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

  if (!changed) return undefined;
  return { ...payload, input };
}

/** The media part for a marker, or a note for the model when it cannot be sent. */
async function mediaPart(
  marker: NativeMediaMarker,
  options: NativeMediaTransformOptions,
): Promise<JsonRecord | string> {
  if (marker.kind !== "audio") {
    return "Video is not sent to the model, so this file was not sent. Work from its file name and any transcript.";
  }
  if (!options.media.audio) {
    return "The current model cannot listen to audio, so this file was not sent.";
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
