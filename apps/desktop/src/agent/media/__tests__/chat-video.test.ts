// @vitest-environment node
import { mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transformChatVideoPayload } from "../chat-video";
import {
  createReadMediaTool,
  decodeMarker,
  encodeMarker,
  READ_MEDIA_TOOL_NAME,
  transformNativeMediaPayload,
  withoutNativeMedia,
} from "../native-media";
import { testMp4 } from "./testVideo";

const watching = {
  provider: "octavo-account",
  id: "any-model",
  api: "openai-completions",
  watchesVideo: true,
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-chat-video-"));
});
afterEach(() => rm(root, { recursive: true, force: true, maxRetries: 5 }));

async function attach(
  name: string,
  bytes: Uint8Array,
  range: { start_seconds?: number; end_seconds?: number } = {},
): Promise<string> {
  await writeFile(path.join(root, name), bytes);
  const tool = createReadMediaTool({
    cwd: root,
    authorizeRead: (target) => Promise.resolve(target),
    videoCacheDirectory: path.join(root, "cache"),
  });
  const result = await tool.execute(
    "call",
    { path: name, ...range },
    undefined,
    undefined,
    { model: watching } as never,
  );
  return (result.content[0] as { text: string }).text;
}

interface Message {
  role: string;
  content: unknown;
  tool_calls?: unknown[];
  tool_call_id?: string;
}

/** A conversation in which each turn's tool calls gave these results. */
function conversation(...turns: string[][]): { messages: Message[] } {
  return {
    messages: turns.flatMap((outputs, turn) => [
      { role: "user", content: `Question ${turn}` },
      {
        role: "assistant",
        content: "",
        tool_calls: outputs.map((_, index) => ({
          id: `call-${turn}-${index}`,
          type: "function",
          function: { name: READ_MEDIA_TOOL_NAME, arguments: "{}" },
        })),
      },
      ...outputs.map((content, index) => ({
        role: "tool",
        tool_call_id: `call-${turn}-${index}`,
        content,
      })),
    ]),
  };
}

const send = async (payload: unknown) =>
  (await transformChatVideoPayload(payload, (file) => readFile(file), {
    audio: false,
    video: true,
    videoFile: true,
  })) as {
    messages: Message[];
  };
const videosIn = ({ messages }: { messages: Message[] }) =>
  messages.flatMap(({ content }) =>
    Array.isArray(content)
      ? (content as { type: string; video_url?: { url: string } }[]).flatMap(
          (part) => (part.video_url ? [part.video_url.url] : []),
        )
      : [],
  );
const dataUrl = (type: string, bytes: Buffer) =>
  `data:${type};base64,${bytes.toString("base64")}`;

/** A result for a video of this size, without the file. */
const large = (name: string, bytes: number, durationSeconds = 10) =>
  `Attached ${name}.\n${encodeMarker({
    kind: "video",
    path: `/videos/${name}`,
    file: `/cache/${name}`,
    mimeType: "video/mp4",
    sha256: "0",
    bytes,
    durationSeconds,
  })}`;
const NO_ROOM = /500 seconds of video and 20 MB/;
const GONE = /no longer available/;

describe("read_media for a model that takes the video file", () => {
  it("keeps a copy and says how long the video is", async () => {
    const video = testMp4(75);
    const text = await attach("clip.mp4", video);
    expect(text).toContain("1:15.0 long");
    const { marker } = decodeMarker(text)!;
    expect(marker).toMatchObject({ durationSeconds: 75, bytes: video.length });
    expect(await readFile(marker.file!)).toEqual(video);
  });

  it("refuses what the service would, and says what to do", async () => {
    await expect(attach("long.mp4", testMp4(501))).rejects.toThrow(
      /501 seconds long.*Cut the part/,
    );
    await expect(attach("large.mp4", testMp4(10, 14_000_000))).rejects.toThrow(
      /up to 14\.0 MB.*smaller copy/,
    );
    await expect(attach("broken.mp4", Buffer.from("no video"))).rejects.toThrow(
      /Convert it to an MP4/,
    );
    await expect(
      attach("clip.mp4", testMp4(10), { start_seconds: 2 }),
    ).rejects.toThrow(/cut the part you need/);
    await expect(attach("talk.mp3", Buffer.from("ID3"))).rejects.toThrow(
      /cannot listen to audio/,
    );
  });
});

describe("transformChatVideoPayload", () => {
  it("sends the videos after all results of the message that asked", async () => {
    const first = testMp4(10);
    const second = testMp4(20);
    const payload = conversation(
      [
        await attach("first.mp4", first),
        "Not found.",
        await attach("second.mov", second),
      ],
      ["Nothing."],
    );
    const { messages } = await send(payload);
    expect(messages.map(({ role }) => role)).toEqual([
      ...["user", "assistant", "tool", "tool", "tool", "user"],
      ...["user", "assistant", "tool"],
    ]);
    expect(messages[5].content).toEqual([
      { type: "text", text: expect.stringContaining("first.mp4") },
      {
        type: "video_url",
        video_url: { url: dataUrl("video/mp4", first) },
      },
      { type: "text", text: expect.stringContaining("second.mov") },
      {
        type: "video_url",
        video_url: { url: dataUrl("video/mov", second) },
      },
    ]);
    expect(JSON.stringify(messages)).not.toContain("pine-native-media");
  });

  it("sends the same bytes after the original changed or went", async () => {
    const payload = conversation([await attach("clip.mp4", testMp4(10))]);
    const before = await send(payload);
    await unlink(path.join(root, "clip.mp4"));
    expect(await send(payload)).toEqual(before);
  });

  it("reads a result whose text pi marked for the cache", async () => {
    const text = await attach("clip.mp4", testMp4(10));
    const payload = conversation([text]);
    const cached = { type: "ephemeral" };
    payload.messages[2].content = [
      { type: "text", text, cache_control: cached },
    ];
    const sent = await send(payload);
    expect(videosIn(sent)).toHaveLength(1);
    expect(sent.messages[2].content).toEqual([
      {
        type: "text",
        text: decodeMarker(text)!.text,
        cache_control: cached,
      },
    ]);
  });

  it("leaves out the oldest videos when they are too long together", async () => {
    const payload = conversation(
      [await attach("a.mp4", testMp4(200))],
      [await attach("b.mp4", testMp4(250))],
      [await attach("c.mp4", testMp4(240))],
    );
    const sent = await send(payload);
    expect(videosIn(sent)).toEqual([
      dataUrl("video/mp4", testMp4(250)),
      dataUrl("video/mp4", testMp4(240)),
    ]);
    expect(sent.messages[2].content).toMatch(NO_ROOM);
  });

  it("counts everything in the request against its size", async () => {
    // The files are missing, so one that fits is asked for and not found.
    const both = conversation(
      [large("a.mp4", 7_000_000)],
      [large("b.mp4", 7_000_000)],
    );
    const notes = async () =>
      (await send(both)).messages
        .filter(({ role }) => role === "tool")
        .map(({ content }) => content);
    expect(await notes()).toEqual([
      expect.stringMatching(GONE),
      expect.stringMatching(GONE),
    ]);
    both.messages[0].content = "x".repeat(2_000_000);
    expect(await notes()).toEqual([
      expect.stringMatching(NO_ROOM),
      expect.stringMatching(GONE),
    ]);
    both.messages[0].content = "x".repeat(12_000_000);
    expect(await notes()).toEqual([
      expect.stringMatching(NO_ROOM),
      expect.stringMatching(NO_ROOM),
    ]);
  });

  it("keeps an older video when a newer one is too large by itself", async () => {
    const payload = conversation(
      [large("a.mp4", 3_000_000)],
      [large("b.mp4", 13_000_000)],
    );
    payload.messages[0].content = "x".repeat(4_000_000);
    const { messages } = await send(payload);
    expect(messages[2].content).toMatch(GONE);
    expect(messages[5].content).toMatch(NO_ROOM);
  });

  it("explains media attached for another kind of model", async () => {
    const marker = {
      path: "/project/file",
      mimeType: "video/mp4",
      sha256: "0",
      bytes: 9,
    };
    const { messages } = await send(
      conversation([
        `Video.\n${encodeMarker({ ...marker, kind: "video", manifest: "/m" })}`,
        `Audio.\n${encodeMarker({ ...marker, kind: "audio" })}`,
      ]),
    );
    expect(messages[2].content).toMatch(/as frames for another model/);
    expect(messages[3].content).toMatch(/cannot listen to audio/);
    expect(messages).toHaveLength(4);
  });

  it("leaves other requests and other tools' results alone", async () => {
    const payload = conversation([await attach("clip.mp4", testMp4(10))]);
    const [call] = payload.messages[1].tool_calls as {
      function: { name: string };
    }[];
    call.function.name = "bash";
    expect(await send(payload)).toBeUndefined();
    expect(await send({ messages: [] })).toBeUndefined();
  });
});

describe("a chat model that takes frames", () => {
  const media = { audio: false, video: true };
  const frames = (payload: unknown) =>
    transformChatVideoPayload(payload, (file) => readFile(file), media);

  async function attachFrames(
    name: string,
    frameBytes: number,
    { hears = false, soundBytes = 2 } = {},
  ) {
    await writeFile(path.join(root, name), "video");
    const tool = createReadMediaTool({
      cwd: root,
      authorizeRead: (target) => Promise.resolve(target),
      videoCacheDirectory: path.join(root, "cache"),
      decodeVideo: () =>
        Promise.resolve({
          durationSeconds: 75,
          width: 1280,
          height: 720,
          startSeconds: 0,
          endSeconds: 75,
          frames: [
            {
              timestampSeconds: 61.5,
              jpegBase64: Buffer.alloc(frameBytes, 1).toString("base64"),
            },
          ],
          audio: {
            startSeconds: 0,
            endSeconds: 75,
            sampleRate: 16_000,
            pcm16Base64: Buffer.alloc(soundBytes).toString("base64"),
          },
        }),
    });
    const result = await tool.execute(
      "call",
      { path: name },
      undefined,
      undefined,
      {
        model: {
          ...watching,
          watchesVideo: false,
          watchesFrames: true,
          hears,
        },
      } as never,
    );
    return (result.content[0] as { text: string }).text;
  }

  it("gets each frame as an image, and is told there is no sound", async () => {
    const text = await attachFrames("clip.mp4", 3);
    expect(text).toMatch(/1 frames .*cannot hear the soundtrack/);
    const payload = conversation([text]);
    const sent = (await frames(payload)) as { messages: Message[] };
    expect(sent.messages.at(-1)).toEqual({
      role: "user",
      content: [
        { type: "text", text: expect.stringContaining("clip.mp4") },
        { type: "text", text: "1:01.5" },
        {
          type: "image_url",
          image_url: { url: "data:image/jpeg;base64,AQEB" },
        },
        { type: "text", text: expect.stringMatching(/cannot listen/) },
      ],
    });
    const all = JSON.stringify(sent);
    expect(all).not.toContain("input_audio");
    expect(all).not.toContain("pine-native-media");
    expect(await frames(payload)).toEqual(sent);
  });

  it("leaves out the oldest frames when they are too large together", async () => {
    const sent = (await frames(
      conversation(
        [await attachFrames("a.mp4", 8_000_000)],
        [await attachFrames("b.mp4", 8_000_000)],
      ),
    )) as { messages: Message[] };
    expect(sent.messages.map(({ role }) => role)).toEqual([
      ...["user", "assistant", "tool"],
      ...["user", "assistant", "tool", "user"],
    ]);
    expect(sent.messages[2].content).toMatch(/not sent.*20 MB/);
  });

  const hearing = (payload: unknown) =>
    transformChatVideoPayload(payload, (file) => readFile(file), {
      audio: true,
      video: true,
    }) as Promise<{ messages: Message[] }>;

  it("gets the soundtrack too when it hears", async () => {
    const text = await attachFrames("clip.mp4", 3, { hears: true });
    expect(text).toContain("with its soundtrack");
    const { messages } = await hearing(conversation([text]));
    expect((messages.at(-1)!.content as unknown[]).slice(-2)).toEqual([
      { type: "text", text: "Soundtrack from 0:00.0 to 1:15.0:" },
      {
        type: "input_audio",
        input_audio: { data: expect.stringMatching(/^UklG/), format: "wav" },
      },
    ]);
  });

  it("keeps the frames when the soundtrack has no room", async () => {
    const sound = { hears: true, soundBytes: 16_000_000 };
    const { messages } = await hearing(
      conversation([await attachFrames("clip.mp4", 3, sound)]),
    );
    const parts = messages.at(-1)!.content as { type: string; text?: string }[];
    expect(parts.map(({ type }) => type)).toContain("image_url");
    expect(parts.map(({ type }) => type)).not.toContain("input_audio");
    expect(parts.at(-1)!.text).toMatch(/shorter range/);
  });

  it("sends a recording, up to what a request has room for", async () => {
    const listen = async (name: string, bytes: Uint8Array) => {
      await writeFile(path.join(root, name), bytes);
      const result = await createReadMediaTool({
        cwd: root,
        authorizeRead: (target) => Promise.resolve(target),
        videoCacheDirectory: path.join(root, "cache"),
      }).execute("call", { path: name }, undefined, undefined, {
        model: { ...watching, watchesVideo: false, hears: true },
      } as never);
      return (result.content[0] as { text: string }).text;
    };
    const { messages } = await hearing(
      conversation([await listen("talk.mp3", Buffer.from("ID3"))]),
    );
    expect(messages.at(-1)!.content).toEqual([
      { type: "text", text: "Media attached by read_media (talk.mp3):" },
      { type: "input_audio", input_audio: { data: "SUQz", format: "mp3" } },
    ]);
    await expect(listen("long.mp3", Buffer.alloc(14_000_001))).rejects.toThrow(
      /audio limit is/,
    );
  });

  it("asks for a file attached for another model again", async () => {
    const sent = (await frames(
      conversation([await attach("clip.mp4", testMp4(10))]),
    )) as { messages: Message[] };
    expect(sent.messages).toHaveLength(3);
    expect(sent.messages[2].content).toMatch(/as a file for another model/);
  });
});

describe("a whole video and other models", () => {
  it("is not sent to a model that takes frames", async () => {
    const output = await attach("clip.mp4", testMp4(10));
    const result = (await transformNativeMediaPayload(
      {
        input: [
          {
            type: "function_call",
            call_id: "a",
            name: READ_MEDIA_TOOL_NAME,
          },
          { type: "function_call_output", call_id: "a", output },
        ],
      },
      {
        media: { audio: true, video: true },
        readFile: (file) => readFile(file),
      },
    )) as { input: { output?: string }[] };
    expect(result.input).toHaveLength(2);
    expect(result.input[1].output).toMatch(/as a file for another model/);
  });

  it("becomes a note for a model without native media", async () => {
    const text = await attach("clip.mp4", testMp4(10));
    const message = {
      role: "toolResult",
      toolName: READ_MEDIA_TOOL_NAME,
      content: [{ type: "text", text }],
    };
    expect(withoutNativeMedia([message])).toEqual([
      {
        ...message,
        content: [
          {
            type: "text",
            text: expect.stringMatching(/long[^]*cannot see video/),
          },
        ],
      },
    ]);
    expect(
      withoutNativeMedia([{ ...message, toolName: "bash" }]),
    ).toBeUndefined();
  });
});
