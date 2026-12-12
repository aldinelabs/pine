import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Model } from "@earendil-works/pi-ai";
import { stream as streamCodex } from "@earendil-works/pi-ai/api/openai-codex-responses";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelBackportSync } from "../../backports/sync";
import {
  createReadMediaTool,
  decodeMarker,
  encodeMarker,
  NativeMediaUploads,
  READ_MEDIA_TOOL_NAME,
  transformNativeMediaPayload,
  type NativeMediaMarker,
} from "../native-media";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-native-media-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

async function readMedia(fileName: string, bytes: Uint8Array) {
  await writeFile(path.join(root, fileName), bytes);
  const tool = createReadMediaTool({
    cwd: root,
    authorizeRead: (target) => Promise.resolve(target),
  });
  const result = await tool.execute(
    "call-1",
    { path: fileName },
    undefined,
    undefined,
    {} as never,
  );
  const text = (result.content[0] as { text: string }).text;
  return { text, marker: decodeMarker(text)!.marker };
}

function payloadWith(output: string, name = READ_MEDIA_TOOL_NAME) {
  return {
    model: "gpt-6.3-astra",
    input: [
      { role: "user", content: [{ type: "input_text", text: "Listen" }] },
      {
        type: "function_call",
        call_id: "call_a",
        name,
        arguments: "{}",
      },
      { type: "function_call_output", call_id: "call_a", output },
    ],
  };
}

describe("read_media", () => {
  it("returns a marker with the file's hash instead of its bytes", async () => {
    const { text, marker } = await readMedia("clip.mp3", Buffer.from("ID3abc"));
    expect(marker).toMatchObject({
      kind: "audio",
      mimeType: "audio/mpeg",
      path: path.join(root, "clip.mp3"),
      bytes: 6,
    });
    expect(text).not.toContain(Buffer.from("ID3abc").toString("base64"));
  });

  it("refuses formats the API does not take", async () => {
    await expect(readMedia("notes.flac", Buffer.from("x"))).rejects.toThrow(
      /read_media takes audio/,
    );
  });

  it("refuses video", async () => {
    await expect(readMedia("shot.mp4", Buffer.from("ftyp"))).rejects.toThrow(
      /read_media takes audio/,
    );
  });
});

describe("transformNativeMediaPayload", () => {
  const media = { audio: true };

  it("follows the tool output with an input_audio part", async () => {
    const { text, marker } = await readMedia("clip.wav", Buffer.from("RIFF"));
    const uploadFileId = vi.fn(() => Promise.resolve("file-audio"));
    const result = (await transformNativeMediaPayload(payloadWith(text), {
      media,
      readFile: (target) => readFile(target),
      uploadFileId,
    })) as { input: unknown[]; tools?: unknown };

    expect(uploadFileId).toHaveBeenCalledWith(marker, expect.any(Uint8Array));
    expect(result.input).toHaveLength(4);
    expect(result.input[2]).toEqual({
      type: "function_call_output",
      call_id: "call_a",
      output: expect.not.stringContaining("pine-native-media"),
    });
    expect(result.input[3]).toEqual({
      role: "user",
      content: [
        { type: "input_text", text: expect.stringContaining("clip.wav") },
        { type: "input_audio", file_id: "file-audio" },
      ],
    });
    expect(result.tools).toBeUndefined();
  });

  it("sends small audio inline when the upload fails", async () => {
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    const result = (await transformNativeMediaPayload(payloadWith(text), {
      media,
      readFile: (target) => readFile(target),
      uploadFileId: () => Promise.reject(new Error("Files API unavailable")),
    })) as { input: { content?: unknown[] }[] };
    expect(result.input[3].content?.[1]).toEqual({
      type: "input_audio",
      audio_url: `data:audio/mpeg;base64,${Buffer.from("ID3").toString("base64")}`,
    });
  });

  it("leaves function tools alone and never declares hosted video_read", async () => {
    // The hosted video_read tool cannot be combined with function tools.
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    const tools = [{ type: "function", name: "read" }];
    const result = (await transformNativeMediaPayload(
      { ...payloadWith(text), tools },
      {
        media,
        readFile: (target) => readFile(target),
        uploadFileId: () => Promise.resolve("file-audio"),
      },
    )) as { tools: unknown[] };
    expect(result.tools).toEqual(tools);
  });

  it("does not send video attached by an earlier version", async () => {
    await writeFile(path.join(root, "shot.mp4"), Buffer.from("ftyp"));
    const marker: NativeMediaMarker = {
      kind: "video",
      path: path.join(root, "shot.mp4"),
      mimeType: "video/mp4",
      sha256: createHash("sha256").update(Buffer.from("ftyp")).digest("hex"),
      bytes: 4,
    };
    const uploadFileId = vi.fn();
    const result = (await transformNativeMediaPayload(
      payloadWith(`Attached shot.mp4.\n${encodeMarker(marker)}`),
      { media, readFile: (target) => readFile(target), uploadFileId },
    )) as { input: { output?: string }[]; tools?: unknown };
    expect(uploadFileId).not.toHaveBeenCalled();
    expect(result.input).toHaveLength(3);
    expect(result.input[2].output).toMatch(/Video is not sent/);
    expect(result.input[2].output).not.toContain("pine-native-media");
    expect(result.tools).toBeUndefined();
  });

  it("tells the model when the file changed since it was attached", async () => {
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    await writeFile(path.join(root, "clip.mp3"), Buffer.from("changed"));
    const uploadFileId = vi.fn();
    const result = (await transformNativeMediaPayload(payloadWith(text), {
      media,
      readFile: (target) => readFile(target),
      uploadFileId,
    })) as { input: { output?: string }[] };
    expect(uploadFileId).not.toHaveBeenCalled();
    expect(result.input).toHaveLength(3);
    expect(result.input[2].output).toMatch(/changed after it was attached/);
  });

  it("sends audio inline when the provider has no Files API", async () => {
    const { text } = await readMedia("clip.m4a", Buffer.from("ftypM4A"));
    const result = (await transformNativeMediaPayload(payloadWith(text), {
      media: { audio: true },
      readFile: (target) => readFile(target),
    })) as { input: { content?: unknown[] }[]; tools?: unknown };
    expect(result.input[3].content?.[1]).toEqual({
      type: "input_audio",
      audio_url: `data:audio/mp4;base64,${Buffer.from("ftypM4A").toString("base64")}`,
    });
    expect(result.tools).toBeUndefined();
  });

  it("tells the model when audio is too large to send inline", async () => {
    const { text, marker } = await readMedia("clip.wav", Buffer.from("RIFF"));
    const large = new Uint8Array(37 * 1024 * 1024);
    const hashed = decodeMarker(text)!;
    const result = (await transformNativeMediaPayload(
      payloadWith(
        text.replace(
          hashed.marker.sha256,
          createHash("sha256").update(large).digest("hex"),
        ),
      ),
      {
        media: { audio: true },
        readFile: (target) =>
          Promise.resolve(target === marker.path ? large : new Uint8Array()),
      },
    )) as { input: { output?: string }[] };
    expect(result.input).toHaveLength(3);
    expect(result.input[2].output).toMatch(/takes audio up to 36\.0 MiB/);
  });

  it("ignores markers outside read_media outputs", async () => {
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    const payload = payloadWith(text, "bash");
    const result = await transformNativeMediaPayload(payload, {
      media: { audio: true },
      readFile: (target) => readFile(target),
      uploadFileId: vi.fn(),
    });
    expect(result).toBeUndefined();
  });

  it("rewrites a request pi-ai built for gpt-6.3-astra", async () => {
    const runtime = await ModelRuntime.create({
      authPath: path.join(root, "auth.json"),
      modelsPath: path.join(root, "models.json"),
      modelsStorePath: path.join(root, "models-store.json"),
      refreshOnCreate: false,
    });
    new ModelBackportSync(runtime).sync();
    const model = runtime.getModel("openai", "gpt-6.3-astra")!;
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    let captured: unknown;
    await runtime.completeSimple(
      { ...model, baseUrl: "http://127.0.0.1:9/v1" },
      {
        messages: [
          { role: "user", content: "Listen to it", timestamp: 1 },
          {
            role: "assistant",
            content: [
              {
                type: "toolCall",
                id: "call_a|fc_1",
                name: READ_MEDIA_TOOL_NAME,
                arguments: { path: "clip.mp3" },
              },
            ],
            api: model.api,
            provider: model.provider,
            model: model.id,
            usage: {
              input: 0,
              output: 0,
              cacheRead: 0,
              cacheWrite: 0,
              totalTokens: 0,
              cost: {
                input: 0,
                output: 0,
                cacheRead: 0,
                cacheWrite: 0,
                total: 0,
              },
            },
            stopReason: "toolUse",
            timestamp: 2,
          },
          {
            role: "toolResult",
            toolCallId: "call_a|fc_1",
            toolName: READ_MEDIA_TOOL_NAME,
            content: [{ type: "text", text }],
            isError: false,
            timestamp: 3,
          },
        ],
      } as never,
      {
        apiKey: "sk-test",
        maxRetries: 0,
        onPayload: async (payload) => {
          captured = await transformNativeMediaPayload(payload, {
            media: { audio: true },
            readFile: (target) => readFile(target),
            uploadFileId: () => Promise.resolve("file-audio"),
          });
          return captured;
        },
      },
    );
    const input = (captured as { input: Record<string, unknown>[] }).input;
    const output = input.findIndex(
      (item) => item.type === "function_call_output",
    );
    expect(output).toBeGreaterThan(-1);
    expect(input[output + 1]).toMatchObject({
      role: "user",
      content: [
        { type: "input_text" },
        { type: "input_audio", file_id: "file-audio" },
      ],
    });
    expect((captured as { tools?: unknown[] }).tools ?? []).not.toContainEqual(
      expect.objectContaining({ type: "video_read" }),
    );
  });
});

describe("transformNativeMediaPayload on the ChatGPT sign-in", () => {
  it("sends inline audio in a request pi-ai built for Codex", async () => {
    const runtime = await ModelRuntime.create({
      authPath: path.join(root, "auth.json"),
      modelsPath: path.join(root, "models.json"),
      modelsStorePath: path.join(root, "models-store.json"),
      refreshOnCreate: false,
    });
    new ModelBackportSync(runtime).sync();
    const model = runtime.getModel(
      "openai-codex",
      "gpt-6.3-astra",
    )! as Model<"openai-codex-responses">;
    const { text } = await readMedia("clip.mp3", Buffer.from("ID3"));
    const claims = Buffer.from(
      JSON.stringify({
        "https://api.openai.com/auth": { chatgpt_account_id: "acct_test" },
      }),
    ).toString("base64url");
    let captured: unknown;
    // pi-ai's Codex stream, so no ChatGPT sign-in is needed to build the request.
    await streamCodex(
      { ...model, baseUrl: "http://127.0.0.1:9/backend-api" },
      {
        messages: [
          { role: "user", content: "Listen to it", timestamp: 1 },
          {
            role: "assistant",
            content: [
              {
                type: "toolCall",
                id: "call_a|fc_1",
                name: READ_MEDIA_TOOL_NAME,
                arguments: { path: "clip.mp3" },
              },
            ],
            api: model.api,
            provider: model.provider,
            model: model.id,
            usage: {
              input: 0,
              output: 0,
              cacheRead: 0,
              cacheWrite: 0,
              totalTokens: 0,
              cost: {
                input: 0,
                output: 0,
                cacheRead: 0,
                cacheWrite: 0,
                total: 0,
              },
            },
            stopReason: "toolUse",
            timestamp: 2,
          },
          {
            role: "toolResult",
            toolCallId: "call_a|fc_1",
            toolName: READ_MEDIA_TOOL_NAME,
            content: [{ type: "text", text }],
            isError: false,
            timestamp: 3,
          },
        ],
      } as never,
      {
        // The Codex access token carries the ChatGPT account id.
        apiKey: `e30.${claims}.sig`,
        maxRetries: 0,
        transport: "sse",
        onPayload: async (payload: unknown) => {
          captured = await transformNativeMediaPayload(payload, {
            media: { audio: true },
            readFile: (target) => readFile(target),
          });
          return captured;
        },
      } as never,
    ).result();
    const body = captured as {
      model: string;
      input: Record<string, unknown>[];
      tools?: { type?: string }[];
    };
    expect(body.model).toBe("gpt-6.3-astra");
    const output = body.input.findIndex(
      (item) => item.type === "function_call_output",
    );
    expect(output).toBeGreaterThan(-1);
    expect(body.input[output + 1]).toMatchObject({
      role: "user",
      content: [
        { type: "input_text" },
        {
          type: "input_audio",
          audio_url: `data:audio/mpeg;base64,${Buffer.from("ID3").toString("base64")}`,
        },
      ],
    });
    expect(body.tools ?? []).not.toContainEqual(
      expect.objectContaining({ type: "video_read" }),
    );
  });
});

describe("NativeMediaUploads", () => {
  const marker: NativeMediaMarker = {
    kind: "audio",
    path: "/tmp/clip.mp3",
    mimeType: "audio/mpeg",
    sha256: "abc",
    bytes: 4,
  };

  it("uploads once per file and endpoint, then reuses the id", async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ id: "file-1" }))),
    );
    const cachePath = path.join(root, "uploads.json");
    const uploads = new NativeMediaUploads(cachePath, fetchImpl);
    const input = {
      baseUrl: "https://api.openai.com/v1/",
      apiKey: "sk-test",
      marker,
      bytes: Buffer.from("ftyp"),
    };

    expect(await uploads.fileId(input)).toBe("file-1");
    expect(
      await new NativeMediaUploads(cachePath, fetchImpl as never).fileId(input),
    ).toBe("file-1");

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.openai.com/v1/files");
    const form = init.body as FormData;
    expect(form.get("purpose")).toBe("user_data");
    expect(form.get("expires_after[anchor]")).toBe("created_at");
  });

  it("uploads again when the provider's copy is about to expire", async () => {
    let now = 0;
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ id: `file-${now}` }))),
    );
    const uploads = new NativeMediaUploads(
      path.join(root, "uploads.json"),
      fetchImpl,
      () => now,
    );
    const input = {
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-test",
      marker,
      bytes: Buffer.from("ftyp"),
    };
    await uploads.fileId(input);
    now = 29.5 * 24 * 60 * 60 * 1000;
    expect(await uploads.fileId(input)).toBe(`file-${now}`);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
