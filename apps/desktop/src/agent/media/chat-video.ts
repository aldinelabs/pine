import path from "node:path";
import type { NativeMediaSupport } from "../backports/catalog";
import { audioLeftOut } from "./audio-room";
import { READ_MEDIA_TOOL_NAME } from "../../shared/nativeMedia";
import {
  AUDIO_NOT_HEARD,
  decodeMarker,
  mediaPart,
  videoParts,
  type NativeMediaMarker,
} from "./native-media";
import { sha256Hex } from "./native-video";
import { MAX_REQUEST_BYTES, MAX_WHOLE_VIDEO_SECONDS } from "./whole-video";

/**
 * `read_media` videos in a Chat Completions request, in the format OpenRouter
 * defines for every model: a `video_url` part with the file as a data URL.
 * A model that takes no video gets the frames Pine took from it as images, and
 * one that hears gets audio as `input_audio` parts.
 */

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What a video adds to the request besides its base64 text. */
const PART_OVERHEAD_BYTES = 1_000;

const NO_ROOM = `This video is not sent with this request: one request takes ${MAX_WHOLE_VIDEO_SECONDS} seconds of video and ${MAX_REQUEST_BYTES / 1_000_000} MB with the whole conversation, and newer videos and other content come first. If you still need it, attach a shorter or smaller copy with ${READ_MEDIA_TOOL_NAME}.`;
const NO_ROOM_FOR_MEDIA = `This file is not sent with this request: one request takes ${MAX_REQUEST_BYTES / 1_000_000} MB with the whole conversation, and newer media and other content come first. If you still need it, call ${READ_MEDIA_TOOL_NAME} again.`;
const NO_ROOM_FOR_SOUND = `The soundtrack is not sent, as one request takes ${MAX_REQUEST_BYTES / 1_000_000} MB with the whole conversation. To hear it, call ${READ_MEDIA_TOOL_NAME} again with a shorter range.`;
const AGAIN = `Call ${READ_MEDIA_TOOL_NAME} again to attach it.`;

interface Attachment {
  message: JsonRecord;
  /** The tool result without its marker. */
  text: string;
  marker: NativeMediaMarker;
}

/** The text of a tool message, which has one text part when it is cached. */
function textOf(content: unknown): string | undefined {
  if (typeof content === "string") return content;
  if (!Array.isArray(content) || content.length !== 1) return undefined;
  const part: unknown = content[0];
  return isRecord(part) && typeof part.text === "string"
    ? part.text
    : undefined;
}

function withText(message: JsonRecord, text: string): JsonRecord {
  return {
    ...message,
    content: Array.isArray(message.content)
      ? [{ ...(message.content[0] as JsonRecord), text }]
      : text,
  };
}

/** The `read_media` results of the request that carry a marker. */
function attachmentsIn(messages: unknown[]): Map<unknown, Attachment> {
  const calls = new Set<unknown>();
  const found = new Map<unknown, Attachment>();
  for (const message of messages) {
    if (!isRecord(message)) continue;
    if (Array.isArray(message.tool_calls)) {
      for (const call of message.tool_calls as unknown[])
        if (
          isRecord(call) &&
          isRecord(call.function) &&
          call.function.name === READ_MEDIA_TOOL_NAME
        )
          calls.add(call.id);
    } else if (message.role === "tool" && calls.has(message.tool_call_id)) {
      const decoded = decodeMarker(textOf(message.content) ?? "");
      if (decoded) found.set(message, { message, ...decoded });
    }
  }
  return found;
}

/**
 * The videos that fit, newest first. It depends on the conversation alone, so
 * the same conversation always sends the same ones.
 */
function thatFit(
  attachments: Iterable<Attachment>,
  otherBytes: number,
): Set<Attachment> {
  const fitting = new Set<Attachment>();
  let bytes = otherBytes;
  let seconds = 0;
  for (const attachment of [...attachments].reverse()) {
    const { file, bytes: size, durationSeconds } = attachment.marker;
    if (!file || durationSeconds === undefined) continue;
    const added = Math.ceil(size / 3) * 4 + PART_OVERHEAD_BYTES;
    // One too large even on its own takes no room from the others.
    if (otherBytes + added > MAX_REQUEST_BYTES) continue;
    bytes += added;
    seconds += durationSeconds;
    // Older ones stay out too, or one would come back once a newer one goes.
    if (bytes > MAX_REQUEST_BYTES || seconds > MAX_WHOLE_VIDEO_SECONDS) break;
    fitting.add(attachment);
  }
  return fitting;
}

/** The video part, or a note for the model when it cannot be sent. */
async function videoPart(
  marker: NativeMediaMarker,
  fits: boolean,
  readFile: (filePath: string) => Promise<Uint8Array>,
): Promise<JsonRecord | string> {
  if (marker.kind === "audio") return AUDIO_NOT_HEARD;
  if (!marker.file)
    return `This video was attached as frames for another model, so it was not sent. ${AGAIN}`;
  if (!fits) return NO_ROOM;
  const bytes = await readFile(marker.file).catch(() => undefined);
  if (!bytes || sha256Hex(bytes) !== marker.sha256)
    return `Pine's copy of this video is no longer available, so it was not sent. ${AGAIN}`;
  // The name OpenRouter lists for QuickTime files.
  const type =
    marker.mimeType === "video/quicktime" ? "video/mov" : marker.mimeType;
  return {
    type: "video_url",
    video_url: {
      url: `data:${type};base64,${Buffer.from(bytes).toString("base64")}`,
    },
  };
}

/** The names Chat Completions has for the types `read_media` takes. */
const AUDIO_FORMATS: Record<string, string> = {
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
};

/** A part for the Responses API as a chat has it. */
function chatPart(part: JsonRecord): JsonRecord {
  if (part.type === "input_image")
    return { type: "image_url", image_url: { url: part.image_url } };
  if (part.type !== "input_audio") return { type: "text", text: part.text };
  const [type, data] = String(part.audio_url)
    .slice("data:".length)
    .split(";base64,");
  return {
    type: "input_audio",
    input_audio: { data, format: AUDIO_FORMATS[type] ?? type.split("/")[1] },
  };
}

/** The same frames and sound that go to the Responses API, as parts of a chat. */
async function mediaParts(
  marker: NativeMediaMarker,
  media: NativeMediaSupport,
  readFile: (filePath: string) => Promise<Uint8Array>,
  audioNote: string | undefined,
): Promise<JsonRecord[] | string> {
  const options = { media, readFile, ...(audioNote ? { audioNote } : {}) };
  const parts =
    marker.kind === "audio"
      ? await mediaPart(marker, options)
      : await videoParts(marker, options);
  return typeof parts === "string" ? parts : [parts].flat().map(chatPart);
}

const sizeOf = (parts: JsonRecord[]) =>
  Buffer.byteLength(JSON.stringify(parts)) + PART_OVERHEAD_BYTES;

/** What each result shows, newest first while there is room, or a note. */
async function mediaThatFit(
  attachments: Iterable<Attachment>,
  otherBytes: number,
  media: NativeMediaSupport,
  readFile: (filePath: string) => Promise<Uint8Array>,
): Promise<Map<Attachment, JsonRecord[] | string>> {
  const shown = new Map<Attachment, JsonRecord[] | string>();
  const all = [...attachments];
  const leftOut = await audioLeftOut(
    all.map(({ marker }) => marker),
    media,
    readFile,
  );
  let bytes = otherBytes;
  for (const attachment of all.reverse()) {
    const { marker } = attachment;
    let parts = await mediaParts(marker, media, readFile, leftOut.get(marker));
    if (typeof parts === "string") {
      shown.set(attachment, parts);
      continue;
    }
    // A long soundtrack is most of a video, which is worth seeing without it.
    if (marker.kind === "video" && bytes + sizeOf(parts) > MAX_REQUEST_BYTES)
      parts = parts.map((part) =>
        part.type === "input_audio"
          ? { type: "text", text: NO_ROOM_FOR_SOUND }
          : part,
      );
    // Once one is left out, older ones stay out too: see `thatFit`.
    bytes += sizeOf(parts);
    shown.set(
      attachment,
      bytes > MAX_REQUEST_BYTES ? NO_ROOM_FOR_MEDIA : parts,
    );
  }
  return shown;
}

/**
 * Puts the media into a Chat Completions payload. All results of one
 * assistant message must follow it directly, so their media come in a user
 * message after the last of them. Returns undefined when nothing changed.
 */
export async function transformChatVideoPayload(
  payload: unknown,
  readFile: (filePath: string) => Promise<Uint8Array>,
  media: NativeMediaSupport,
): Promise<unknown> {
  if (!isRecord(payload) || !Array.isArray(payload.messages)) return undefined;
  const attachments = attachmentsIn(payload.messages);
  if (attachments.size === 0) return undefined;
  const otherBytes = Buffer.byteLength(JSON.stringify(payload));
  const fitting = thatFit(attachments.values(), otherBytes);
  const shownMedia = media.videoFile
    ? undefined
    : await mediaThatFit(attachments.values(), otherBytes, media, readFile);

  const messages: unknown[] = [];
  let parts: JsonRecord[] = [];
  const flush = () => {
    if (parts.length > 0) messages.push({ role: "user", content: parts });
    parts = [];
  };
  for (const message of payload.messages as unknown[]) {
    if (!isRecord(message) || message.role !== "tool") flush();
    const attachment = attachments.get(message);
    if (!attachment) {
      messages.push(message);
      continue;
    }
    const { marker, text } = attachment;
    const shown =
      shownMedia?.get(attachment) ??
      (await videoPart(marker, fitting.has(attachment), readFile));
    if (typeof shown === "string") {
      messages.push(withText(attachment.message, `${text}\n${shown}`));
      continue;
    }
    messages.push(withText(attachment.message, text));
    parts.push(
      {
        type: "text",
        text: `${marker.kind === "video" ? "Video" : "Media"} attached by ${READ_MEDIA_TOOL_NAME} (${path.basename(marker.path)})${marker.manifest ? ". Each frame follows its timestamp" : ""}:`,
      },
      ...(Array.isArray(shown) ? shown : [shown]),
    );
  }
  flush();
  return { ...payload, messages };
}
