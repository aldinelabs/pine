import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { nativeMediaSupport } from "../../backports/catalog";
import { audioLeftOut, decodedAudio } from "../audio-room";
import {
  createReadMediaTool,
  encodeMarker,
  READ_MEDIA_TOOL_NAME,
  transformNativeMediaPayload,
  type NativeMediaMarker,
} from "../native-media";
import { transformChatVideoPayload } from "../chat-video";

/** A WAV header that promises so much sound, without the sound. */
function wav(seconds: number, rate = 16_000, channels = 1): Uint8Array {
  const bytes = Buffer.alloc(44);
  bytes.write("RIFF", 0);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * channels * 2, 28);
  bytes.writeUInt16LE(channels * 2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(seconds * rate * channels * 2, 40);
  return bytes;
}

/** An Opus stream with only its first page and its last. */
function opus(seconds: number): Uint8Array {
  const page = (granule: number, packet: Buffer) => {
    const header = Buffer.alloc(28);
    header.write("OggS", 0);
    header.writeBigInt64LE(BigInt(granule), 6);
    header[26] = 1;
    header[27] = packet.length;
    return Buffer.concat([header, packet]);
  };
  const head = Buffer.alloc(19);
  head.write("OpusHead", 0);
  head[9] = 2;
  head.writeUInt32LE(16_000, 12);
  return Buffer.concat([
    page(0, head),
    page(seconds * 48_000, Buffer.alloc(8)),
  ]);
}

const MINUTE = 60 * 16_000 * 2;
const media = {
  audio: true,
  video: true,
  audioLimit: { seconds: 1_200, decodedBytes: 30 * MINUTE },
};

describe("decodedAudio", () => {
  it("goes by the samples, not by the size of the file", async () => {
    expect(await decodedAudio(opus(60))).toEqual({
      seconds: 60,
      bytes: 60 * 48_000 * 2 * 2,
    });
    expect(await decodedAudio(Buffer.from("ID3"))).toBeUndefined();
  });

  it("reads a WAV file from its header", async () => {
    const file = Buffer.concat([wav(1, 8_000), Buffer.alloc(16_000)]);
    const { seconds, bytes } = (await decodedAudio(file))!;
    expect(seconds).toBeCloseTo(1, 1);
    expect(bytes).toBeGreaterThanOrEqual(16_000);
    expect(bytes).toBeLessThan(16_200);
  });
});

/** Recordings of so many minutes, in the order of the conversation. */
function recordings(name: string, minutes: number[]) {
  const files = new Map(
    minutes.map((each, index) => [
      `/${name}-${index}.ogg`,
      // 48 kHz stereo is six times 16 kHz mono.
      opus((each * 60) / 6),
    ]),
  );
  const markers = [...files].map(([file, bytes]): NativeMediaMarker => ({
    kind: "audio",
    path: file,
    mimeType: "audio/ogg",
    sha256: file,
    bytes: bytes.byteLength,
  }));
  return {
    markers,
    readFile: (file: string) => Promise.resolve(files.get(file)!),
  };
}

describe("audioLeftOut", () => {
  it("keeps the newest recordings that fit, and none older than one left out", async () => {
    const { markers, readFile } = recordings("fit", [1, 15, 15, 14]);
    const leftOut = await audioLeftOut(markers, media, readFile);
    expect([...leftOut.keys()]).toEqual([markers[1], markers[0]]);
    expect(leftOut.get(markers[0])).toMatch(/newer audio comes first/);
  });

  it("takes no room for one that is too large by itself", async () => {
    const { markers, readFile } = recordings("large", [15, 31, 15]);
    const leftOut = await audioLeftOut(markers, media, readFile);
    expect([...leftOut.keys()]).toEqual([markers[1]]);
    expect(leftOut.get(markers[1])).toMatch(/16 kHz mono/);
  });

  it("leaves out nothing for a model without the limit", async () => {
    const { markers, readFile } = recordings("free", [31, 31]);
    const free = { audio: true, video: true };
    expect((await audioLeftOut(markers, free, readFile)).size).toBe(0);
  });
});

describe("a request with more audio than fits", () => {
  const old = opus(600);
  const recent = opus(599);
  const hash = (bytes: Uint8Array) =>
    createHash("sha256").update(bytes).digest("hex");
  const results = [old, recent].map((bytes, index) => ({
    id: `call-${index}`,
    text: `Attached.\n${encodeMarker({ kind: "audio", path: `/${index}`, mimeType: "audio/ogg", sha256: hash(bytes), bytes: bytes.byteLength })}`,
  }));
  const readFile = (file: string) =>
    Promise.resolve(file === "/0" ? old : recent);
  const limited = {
    ...media,
    audioLimit: { seconds: 1_200, decodedBytes: 150_000_000 },
  };

  it("carries only the newest through the Responses API", async () => {
    const { input } = (await transformNativeMediaPayload(
      {
        input: results.flatMap(({ id, text }) => [
          { type: "function_call", name: READ_MEDIA_TOOL_NAME, call_id: id },
          { type: "function_call_output", call_id: id, output: text },
        ]),
      },
      { media: limited, readFile },
    )) as { input: { output?: string; content?: { type: string }[] }[] };
    expect(input).toHaveLength(5);
    expect(input[1].output).toMatch(/newer audio comes first/);
    expect(input[4].content!.map(({ type }) => type)).toEqual([
      "input_text",
      "input_audio",
    ]);
  });

  it("carries only the newest in a chat", async () => {
    const { messages } = (await transformChatVideoPayload(
      {
        messages: results.flatMap(({ id, text }) => [
          {
            role: "assistant",
            tool_calls: [{ id, function: { name: READ_MEDIA_TOOL_NAME } }],
          },
          { role: "tool", tool_call_id: id, content: text },
        ]),
      },
      readFile,
      limited,
    )) as { messages: { role: string; content: unknown }[] };
    expect(messages.map(({ role }) => role)).toEqual([
      "assistant",
      "tool",
      "assistant",
      "tool",
      "user",
    ]);
    expect(messages[1].content).toMatch(/newer audio comes first/);
  });
});

it("says at once that a recording is too long or too large", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-audio-room-"));
  try {
    const tool = createReadMediaTool({
      cwd: root,
      authorizeRead: (target) => Promise.resolve(target),
      videoCacheDirectory: root,
    });
    const model = {
      provider: "openai",
      id: "gpt-6.3-astra",
      api: "openai-responses",
    } as const;
    expect(nativeMediaSupport(model)?.audioLimit).toEqual({
      seconds: 1_200,
      decodedBytes: 67_108_864,
    });
    const attach = async (name: string, bytes: Uint8Array) => {
      await writeFile(path.join(root, name), bytes);
      return tool.execute("call", { path: name }, undefined, undefined, {
        model,
      } as never);
    };
    await expect(attach("long.ogg", opus(1_201))).rejects.toThrow(/20 minutes/);
    await expect(attach("wide.ogg", opus(600))).rejects.toThrow(/16 kHz mono/);
    await expect(attach("talk.ogg", opus(300))).resolves.toBeDefined();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
