import {
  isContextOverflow,
  type AssistantMessage,
} from "@earendil-works/pi-ai";
import { estimateTokens } from "@earendil-works/pi-coding-agent";
import type { NativeMediaSupport } from "../backports/catalog";
import {
  bufferByteSource,
  readMediaInfo,
} from "../../lib/previewProperties/mediaInfo";
import { READ_MEDIA_TOOL_NAME } from "../../shared/nativeMedia";
import { decodeMarker, type NativeMediaMarker } from "./native-media";
import { loadVideoManifest } from "./native-video";

/**
 * How much audio one request holds. OpenAI counts it decoded, over the whole
 * conversation, and refuses the request when it is more, so every later turn
 * would fail as well. Pine compacts the conversation before a recording that
 * would not fit is attached, because leaving out an older one changes what the
 * provider has cached. It is only left out when that was not possible.
 *
 * OpenAI does not say what it decodes to; that one recording
 * of 20 minutes can be over the limit fits 16-bit samples at the recording's
 * own rate and channels, which is what is counted here.
 */

const BYTES_PER_SAMPLE = 2;
/** Opus decodes to this whatever its header says went in. */
const OPUS_RATE = 48_000;
const OGG_PAGE_HEADER = 27;

export interface DecodedAudio {
  seconds: number;
  bytes: number;
}

/** The time of the last page, which Ogg has instead of a duration. */
function oggSeconds(file: Uint8Array, rate: number): number | undefined {
  const bytes = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  const page = bytes.lastIndexOf("OggS");
  if (page === -1 || page + OGG_PAGE_HEADER > bytes.length) return undefined;
  const samples = Number(bytes.readBigInt64LE(page + 6));
  return samples > 0 ? samples / rate : undefined;
}

/** What a recording decodes to, or undefined when its headers do not say. */
export async function decodedAudio(
  bytes: Uint8Array,
): Promise<DecodedAudio | undefined> {
  const info = await readMediaInfo(bufferByteSource(bytes)).catch(
    () => undefined,
  );
  if (!info?.sampleRate) return undefined;
  const rate = info.audioCodec === "Opus" ? OPUS_RATE : info.sampleRate;
  const seconds =
    info.duration ??
    oggSeconds(bytes, rate) ??
    (info.bitrate ? (bytes.byteLength * 8) / info.bitrate : undefined);
  if (!seconds || !Number.isFinite(seconds)) return undefined;
  return {
    seconds,
    bytes: Math.ceil(seconds * rate) * (info.channels ?? 2) * BYTES_PER_SAMPLE,
  };
}

/** By the hash of the file, as each request asks again. */
const known = new Map<string, number>();

async function sizeOf(
  marker: NativeMediaMarker,
  readFile: (filePath: string) => Promise<Uint8Array>,
): Promise<number> {
  if (marker.kind === "video") {
    if (!marker.manifest) return 0;
    // Pine stores soundtracks as 16-bit PCM.
    const manifest = await loadVideoManifest(marker.manifest, marker.sha256);
    return manifest?.audio?.bytes ?? 0;
  }
  const before = known.get(marker.sha256);
  if (before !== undefined) return before;
  const bytes = await readFile(marker.path).catch(() => undefined);
  // A file that is gone is not sent.
  if (!bytes) return 0;
  const size = (await decodedAudio(bytes))?.bytes ?? bytes.byteLength;
  known.set(marker.sha256, size);
  return size;
}

const NO_ROOM = `This audio is not sent with this request: the conversation holds more audio than one request takes, and newer audio comes first. If you still need it, call ${READ_MEDIA_TOOL_NAME} again.`;
const TOO_LARGE = `This audio is not sent, as it is more than one request takes once decoded. If you still need it, convert it to 16 kHz mono or cut it into shorter files, then attach that with ${READ_MEDIA_TOOL_NAME}.`;

/**
 * Why each recording that does not fit is left out. The newest come first,
 * and it depends on the conversation alone, so that the same conversation
 * always sends the same ones.
 */
export async function audioLeftOut(
  /** In the order of the conversation. */
  markers: readonly NativeMediaMarker[],
  { audio, audioLimit }: NativeMediaSupport,
  readFile: (filePath: string) => Promise<Uint8Array>,
): Promise<Map<NativeMediaMarker, string>> {
  const leftOut = new Map<NativeMediaMarker, string>();
  if (!audio || !audioLimit) return leftOut;
  let total = 0;
  for (const marker of [...markers].reverse()) {
    const size = await sizeOf(marker, readFile);
    if (size === 0) continue;
    // One too large by itself takes no room from the others.
    if (size > audioLimit.decodedBytes) {
      leftOut.set(marker, TOO_LARGE);
      continue;
    }
    // Once one is left out, older ones stay out too, or one would come back
    // when a newer one goes.
    total += size;
    if (total > audioLimit.decodedBytes) leftOut.set(marker, NO_ROOM);
  }
  return leftOut;
}

/** The markers of what `read_media` attached to these messages. */
export function mediaMarkersIn(
  messages: readonly { role: string }[],
): NativeMediaMarker[] {
  return messages.flatMap((message) => {
    const { toolName, content } = message as {
      toolName?: unknown;
      content?: unknown;
    };
    if (
      message.role !== "toolResult" ||
      toolName !== READ_MEDIA_TOOL_NAME ||
      !Array.isArray(content)
    )
      return [];
    return content.flatMap((part: { text?: unknown }) => {
      const decoded =
        typeof part.text === "string" ? decodeMarker(part.text) : undefined;
      return decoded ? [decoded.marker] : [];
    });
  });
}

/** Whether attaching `added` would push out audio that is sent now. */
export async function audioWouldPushOut(
  attached: readonly NativeMediaMarker[],
  added: NativeMediaMarker,
  media: NativeMediaSupport,
  readFile: (filePath: string) => Promise<Uint8Array>,
): Promise<boolean> {
  const now = await audioLeftOut(attached, media, readFile);
  const then = await audioLeftOut([...attached, added], media, readFile);
  return attached.some((marker) => then.has(marker) && !now.has(marker));
}

/**
 * How much a compaction may keep once the provider refused a conversation
 * with recordings as too long: what came after the last one. Recordings count
 * for little in tokens, so Pi would keep recent ones and be refused again.
 * Undefined in any other case.
 */
export function tokensAfterRefusedAudio(
  branch: readonly { type: string }[],
  messages: readonly { role: string }[],
): number | undefined {
  const last = [...branch]
    .reverse()
    .find(
      (entry): entry is { type: "message"; message: { role: string } } =>
        entry.type === "message",
    )?.message;
  if (
    last?.role !== "assistant" ||
    (last as AssistantMessage).stopReason !== "error" ||
    !isContextOverflow(last as AssistantMessage)
  )
    return undefined;
  let tokens = 1;
  for (const message of [...messages].reverse()) {
    if (mediaMarkersIn([message]).length > 0) return tokens;
    tokens += estimateTokens(message as Parameters<typeof estimateTokens>[0]);
  }
  return undefined;
}
